import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import * as nodePty from '@lydell/node-pty'
import type { IPty } from '@lydell/node-pty'
import { buildSpawnPlan, resolveCwd, resolveExecutable, resolveLaunch } from './spawn'
import { ACCENT_COLORS, DEFAULT_ACCENT } from '../../src/types/session'
import type {
  CreateSessionInput,
  SessionMeta,
  UpdateSessionPatch
} from '../../src/types/session'

const DEFAULT_COLS = 80
const DEFAULT_ROWS = 24
// How long to wait for a killed PTY to actually report exit before force-killing
// its process tree and giving up the wait (so restart() can never hang forever).
const KILL_TIMEOUT_MS = 2500

/**
 * Internal record pairing the persisted metadata with the live PTY handle and
 * its disposables. The `meta` object is the single source of truth that gets
 * persisted and shipped to the renderer; everything else stays in the main
 * process and is never serialized.
 */
interface LiveSession {
  meta: SessionMeta
  pty: IPty | null
  /**
   * OS pid of the spawned process, retained separately so we can hard-kill its
   * whole tree (Windows `taskkill /T`) even after `pty` has been nulled.
   */
  ptyPid: number | null
  /**
   * True while we are intentionally tearing down the process (stop / restart /
   * remove) so the exit handler can report `stopped` rather than `exited`.
   */
  stopping: boolean
  dataDisposable: { dispose(): void } | null
  exitDisposable: { dispose(): void } | null
}

/** Strongly-typed events emitted by {@link SessionManager}. */
export interface SessionManagerEvents {
  data: (id: string, data: string) => void
  status: (meta: SessionMeta) => void
  exit: (id: string, exitCode: number, signal: number | undefined) => void
  /** Fired whenever persisted state changes and should be written to disk. */
  persist: () => void
}

export declare interface SessionManager {
  on<E extends keyof SessionManagerEvents>(event: E, listener: SessionManagerEvents[E]): this
  emit<E extends keyof SessionManagerEvents>(
    event: E,
    ...args: Parameters<SessionManagerEvents[E]>
  ): boolean
}

/**
 * Owns the lifecycle of every agent session and the node-pty processes behind
 * them. The renderer never talks to node-pty directly — it drives this class
 * through IPC, and receives output/status as events.
 */
export class SessionManager extends EventEmitter {
  private sessions = new Map<string, LiveSession>()
  private defaultCommand: string

  constructor(defaultCommand = 'claude') {
    super()
    this.defaultCommand = (defaultCommand || 'claude').trim() || 'claude'
  }

  /** Snapshot of all session metadata, ordered by creation time. */
  list(): SessionMeta[] {
    return [...this.sessions.values()]
      .map((s) => s.meta)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
  }

  getMeta(id: string): SessionMeta | undefined {
    return this.sessions.get(id)?.meta
  }

  /**
   * Seed the manager from persisted metadata on startup. No PTYs are spawned —
   * any session that was "running" when the app last closed is shown as
   * `stopped` so the user can explicitly restart it.
   */
  loadFromStore(metas: SessionMeta[]): void {
    if (!Array.isArray(metas)) return
    for (const raw of metas) {
      // Defend against corrupt / hand-edited / older-format state files: skip
      // entries with no usable id (a missing/duplicate id would collide in the
      // map) and supply safe defaults for every field rather than spreading raw.
      if (!raw || typeof raw.id !== 'string' || !raw.id) continue
      if (this.sessions.has(raw.id)) continue

      const createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
      const command = (raw.command ?? '').trim() || this.defaultCommand
      // A persisted session is never live at startup → coerce running→stopped.
      const status =
        raw.status === 'running'
          ? 'stopped'
          : raw.status === 'exited' || raw.status === 'error' || raw.status === 'stopped'
            ? raw.status
            : 'stopped'

      const meta: SessionMeta = {
        id: raw.id,
        name: (raw.name ?? '').trim() || deriveName(command),
        description: clampDescription(raw.description),
        command,
        cwd: (raw.cwd ?? '').trim() || homedir(),
        env: sanitizeEnv(raw.env),
        autoStart: Boolean(raw.autoStart),
        status,
        createdAt,
        lastActiveAt: Number.isFinite(raw.lastActiveAt) ? raw.lastActiveAt : createdAt,
        exitCode: raw.exitCode ?? null,
        errorMessage: status === 'error' ? raw.errorMessage ?? null : null,
        color: isAccentColor(raw.color) ? raw.color.trim() : DEFAULT_ACCENT,
        pinned: Boolean(raw.pinned),
        pid: null,
        startedAt: Number.isFinite(raw.startedAt) ? raw.startedAt : null
      }
      this.sessions.set(meta.id, {
        meta,
        pty: null,
        ptyPid: null,
        stopping: false,
        dataDisposable: null,
        exitDisposable: null
      })
    }
  }

  create(input: CreateSessionInput): SessionMeta {
    const now = Date.now()
    const command = (input.command ?? this.defaultCommand).trim() || this.defaultCommand
    const meta: SessionMeta = {
      id: randomUUID(),
      name: (input.name ?? '').trim() || deriveName(command),
      description: clampDescription(input.description),
      command,
      cwd: (input.cwd ?? '').trim() || homedir(),
      env: sanitizeEnv(input.env),
      autoStart: Boolean(input.autoStart),
      status: 'stopped',
      createdAt: now,
      lastActiveAt: now,
      exitCode: null,
      errorMessage: null,
      color: isAccentColor(input.color) ? input.color.trim() : this.pickColor(),
      pinned: Boolean(input.pinned),
      pid: null,
      startedAt: null
    }
    this.sessions.set(meta.id, {
      meta,
      pty: null,
      ptyPid: null,
      stopping: false,
      dataDisposable: null,
      exitDisposable: null
    })
    this.emit('status', meta)
    this.emit('persist')
    if (meta.autoStart) this.start(meta.id)
    return meta
  }

  /** Spawn the PTY for a session. Safe to call on an already-running session. */
  start(id: string): SessionMeta {
    const live = this.require(id)
    if (live.pty) return live.meta // already running

    const check = resolveCwd(live.meta.cwd)
    if (!check.ok) {
      return this.fail(live, check.error ?? 'Invalid working directory')
    }

    let plan
    try {
      plan = buildSpawnPlan(live.meta.command)
    } catch (err) {
      return this.fail(live, (err as Error).message)
    }

    const env = this.buildEnv(live.meta.env)

    // Resolve to a concrete executable path up front (handles Windows PATHEXT,
    // which node-pty does not do for a bare command name). Relative paths
    // resolve against the session's working directory, not the app's.
    const executable = resolveExecutable(plan.file, env, check.dir)
    if (!executable) {
      return this.fail(
        live,
        `Command not found: "${plan.file}". Make sure it is installed and on your PATH.`
      )
    }

    // node-pty can only CreateProcess a real executable, so wrap .cmd/.bat/.ps1
    // shims (e.g. an npm-installed `claude`) in their interpreter.
    const launch = resolveLaunch(executable, plan.args, env, check.dir)

    let proc: IPty
    try {
      proc = nodePty.spawn(launch.file, launch.args, {
        name: 'xterm-256color',
        cols: DEFAULT_COLS,
        rows: DEFAULT_ROWS,
        cwd: check.dir,
        env
      })
    } catch (err) {
      return this.fail(live, friendlySpawnError(err, plan.file))
    }

    live.pty = proc
    live.ptyPid = proc.pid
    live.stopping = false
    live.meta.status = 'running'
    live.meta.exitCode = null
    live.meta.errorMessage = null
    live.meta.pid = proc.pid
    live.meta.startedAt = Date.now()
    live.meta.lastActiveAt = Date.now()
    this.emit('status', live.meta)
    this.emit('persist')

    // Stream output to listeners (forwarded to the renderer in index.ts).
    live.dataDisposable = proc.onData((chunk) => {
      // node-pty's ConPTY pid is 0 at spawn and only resolves once the console
      // connection completes (shortly before the first output). Capture the real
      // pid here so the UI shows it and — crucially — so hardKillTree() can reap
      // the whole process tree (it no-ops on pid <= 0).
      if (!live.ptyPid && proc.pid) {
        live.ptyPid = proc.pid
        live.meta.pid = proc.pid
        this.emit('status', live.meta)
        this.emit('persist')
      }
      live.meta.lastActiveAt = Date.now()
      this.emit('data', id, chunk)
    })

    // Handle process exit (clean exit, crash, or kill).
    live.exitDisposable = proc.onExit(({ exitCode, signal }) => {
      const wasStopping = live.stopping
      this.disposePty(live)
      live.meta.exitCode = exitCode
      live.meta.status = wasStopping ? 'stopped' : 'exited'
      live.meta.pid = null
      live.meta.lastActiveAt = Date.now()
      this.emit('exit', id, exitCode, signal)
      this.emit('status', live.meta)
      this.emit('persist')
    })

    return live.meta
  }

  /** Gracefully stop a running session. Resolves its status to `stopped`. */
  stop(id: string): SessionMeta {
    const live = this.require(id)
    if (!live.pty) {
      if (live.meta.status === 'running') {
        live.meta.status = 'stopped'
        this.emit('status', live.meta)
        this.emit('persist')
      }
      return live.meta
    }
    live.stopping = true
    const pid = live.pty.pid || live.ptyPid
    try {
      live.pty.kill()
      // Also reap the whole process tree on Windows; node-pty does not always
      // kill detached grandchildren (e.g. MCP servers, background daemons).
      this.hardKillTree(pid)
    } catch {
      // If kill throws the process may still be alive; force-kill, then clean up.
      this.hardKillTree(pid)
      this.disposePty(live)
      live.meta.status = 'stopped'
      this.emit('status', live.meta)
      this.emit('persist')
    }
    return live.meta
  }

  /** Stop (if needed) then start a session again. */
  async restart(id: string): Promise<SessionMeta> {
    const live = this.require(id)
    await this.killAndWait(live)
    return this.start(id)
  }

  /** Rename a session. */
  rename(id: string, name: string): SessionMeta {
    const live = this.require(id)
    const trimmed = (name ?? '').trim()
    if (trimmed) {
      live.meta.name = trimmed
      this.emit('status', live.meta)
      this.emit('persist')
    }
    return live.meta
  }

  /** Create an independent copy of a session (never auto-started). */
  duplicate(id: string): SessionMeta {
    const src = this.require(id).meta
    return this.create({
      name: `${src.name} copy`,
      description: src.description,
      command: src.command,
      cwd: src.cwd,
      env: { ...src.env },
      autoStart: false,
      color: src.color
    })
  }

  /**
   * Edit an existing session's configuration. Changes to command/cwd/env take
   * effect on the next start/restart; a currently-running PTY is not disturbed.
   */
  update(id: string, patch: UpdateSessionPatch): SessionMeta {
    const live = this.require(id)
    const m = live.meta
    if (typeof patch.name === 'string' && patch.name.trim()) m.name = patch.name.trim()
    if (typeof patch.description === 'string') m.description = clampDescription(patch.description)
    if (typeof patch.command === 'string' && patch.command.trim()) m.command = patch.command.trim()
    if (typeof patch.cwd === 'string') m.cwd = patch.cwd.trim() || homedir()
    if (patch.env) m.env = sanitizeEnv(patch.env)
    if (typeof patch.autoStart === 'boolean') m.autoStart = patch.autoStart
    if (isAccentColor(patch.color)) m.color = patch.color.trim()
    if (typeof patch.pinned === 'boolean') m.pinned = patch.pinned
    this.emit('status', m)
    this.emit('persist')
    return m
  }

  /** Kill and forget a session entirely. */
  remove(id: string): void {
    const live = this.sessions.get(id)
    if (!live) return
    if (live.pty) {
      live.stopping = true
      const pid = live.pty.pid || live.ptyPid
      try {
        live.pty.kill()
      } catch {
        /* ignore */
      }
      this.hardKillTree(pid)
    }
    // Drop listeners immediately so no late events fire for a removed session.
    this.disposePty(live)
    this.sessions.delete(id)
    this.emit('persist')
  }

  /** Forward input keystrokes to a running PTY. */
  write(id: string, data: string): void {
    const live = this.sessions.get(id)
    if (live?.pty) {
      live.meta.lastActiveAt = Date.now()
      live.pty.write(data)
    }
  }

  /** Resize a running PTY to match the renderer's terminal dimensions. */
  resize(id: string, cols: number, rows: number): void {
    const live = this.sessions.get(id)
    if (!live?.pty) return
    const c = Math.max(1, Math.floor(cols))
    const r = Math.max(1, Math.floor(rows))
    if (!Number.isFinite(c) || !Number.isFinite(r)) return
    try {
      live.pty.resize(c, r)
    } catch {
      // Resizing a dying PTY can throw; safe to ignore.
    }
  }

  /** Kill every live PTY. Called when the app is quitting. */
  killAll(): void {
    for (const live of this.sessions.values()) {
      if (live.pty) {
        live.stopping = true
        const pid = live.pty.pid || live.ptyPid
        try {
          live.pty.kill()
        } catch {
          /* ignore */
        }
        // Synchronous so the whole tree is reaped before the app exits.
        this.hardKillTree(pid)
        this.disposePty(live)
      }
    }
  }

  // ---- internals -----------------------------------------------------------

  /** Pick the next accent color from the palette, cycling by session count. */
  private pickColor(): string {
    return ACCENT_COLORS[this.sessions.size % ACCENT_COLORS.length]
  }

  private require(id: string): LiveSession {
    const live = this.sessions.get(id)
    if (!live) throw new Error(`Session not found: ${id}`)
    return live
  }

  /** Mark a session as failed with a friendly message and emit updates. */
  private fail(live: LiveSession, message: string): SessionMeta {
    this.disposePty(live)
    live.meta.status = 'error'
    live.meta.errorMessage = message
    live.meta.lastActiveAt = Date.now()
    this.emit('status', live.meta)
    this.emit('persist')
    return live.meta
  }

  /** Dispose PTY listeners and drop the handle (does not change status). */
  private disposePty(live: LiveSession): void {
    live.dataDisposable?.dispose()
    live.exitDisposable?.dispose()
    live.dataDisposable = null
    live.exitDisposable = null
    live.pty = null
    live.ptyPid = null
    // The live PID is meaningless once the handle is gone; clearing it here
    // covers every teardown path (stop-catch, killAndWait timeout/catch, fail).
    live.meta.pid = null
  }

  /**
   * Hard-kill a process and its entire child tree by OS pid. On Windows this
   * uses `taskkill /T /F`, which reaps grandchildren (e.g. MCP servers) that the
   * conpty console-process list can miss. No-op on non-Windows / invalid pid.
   */
  private hardKillTree(pid: number | null): void {
    if (process.platform !== 'win32' || !pid || pid <= 0) return
    try {
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    } catch {
      /* process already gone — ignore */
    }
  }

  /**
   * Kill a PTY and resolve once it has actually exited, so a restart can spawn
   * a fresh process without racing the old one. Resolves immediately if the
   * session is not running.
   */
  private killAndWait(live: LiveSession): Promise<void> {
    return new Promise((resolve) => {
      if (!live.pty) {
        resolve()
        return
      }
      live.stopping = true
      const proc = live.pty
      const pid = proc.pid || live.ptyPid
      let settled = false
      let timer: ReturnType<typeof setTimeout>
      const done = (): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve()
      }
      // The manager's own onExit handler (registered in start) runs first and
      // tears down state; this one-shot listener simply unblocks the restart.
      const disposable = proc.onExit(() => {
        disposable.dispose()
        done()
      })
      // Bounded wait: if the PTY never reports exit (e.g. a wedged conpty),
      // force-kill the tree and proceed so restart() can never hang forever.
      timer = setTimeout(() => {
        this.hardKillTree(pid)
        disposable.dispose()
        this.disposePty(live)
        done()
      }, KILL_TIMEOUT_MS)
      try {
        proc.kill()
        this.hardKillTree(pid)
      } catch {
        this.hardKillTree(pid)
        disposable.dispose()
        this.disposePty(live)
        done()
      }
    })
  }

  /** Merge the inherited environment with the session's extra variables. */
  private buildEnv(extra: Record<string, string>): Record<string, string> {
    const env: Record<string, string> = {}
    for (const [k, v] of Object.entries(process.env)) {
      if (typeof v === 'string') env[k] = v
    }
    for (const [k, v] of Object.entries(extra ?? {})) {
      env[k] = String(v)
    }
    env.TERM = env.TERM || 'xterm-256color'
    return env
  }
}

const MAX_DESCRIPTION = 280

/** Coerce arbitrary input into a trimmed, length-capped description string. */
function clampDescription(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().slice(0, MAX_DESCRIPTION) : ''
}

/** Accept only a hex color (#rgb/#rrggbb) or a palette color as an accent. */
function isAccentColor(c: unknown): c is string {
  if (typeof c !== 'string') return false
  const v = c.trim()
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) || ACCENT_COLORS.includes(v)
}

/** Derive a default session name from the first token of the command. */
function deriveName(command: string): string {
  const first = command.trim().split(/\s+/)[0]
  return first || 'Session'
}

/** Keep only string→string entries from a possibly-dirty env object. */
function sanitizeEnv(env?: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  if (!env) return out
  for (const [k, v] of Object.entries(env)) {
    const key = String(k).trim()
    if (key) out[key] = String(v)
  }
  return out
}

/** Turn raw spawn errors into actionable messages. */
function friendlySpawnError(err: unknown, file: string): string {
  const e = err as NodeJS.ErrnoException
  if (e && (e.code === 'ENOENT' || /ENOENT|not found|cannot find/i.test(e.message ?? ''))) {
    return `Command not found: "${file}". Make sure it is installed and on your PATH.`
  }
  return (e && e.message) || `Failed to start "${file}"`
}
