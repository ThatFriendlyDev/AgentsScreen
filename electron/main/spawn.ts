import { existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join, resolve as resolvePath } from 'node:path'

/**
 * Split a command line into tokens, honoring single and double quotes so that
 * arguments containing spaces survive (e.g. `claude --foo "bar baz"`).
 * This is intentionally simple — it does not expand env vars, globs, or pipes.
 * Commands are spawned directly (not through a shell), which keeps process
 * lifetime and exit codes clean and avoids shell-injection surprises.
 */
export function tokenizeCommand(command: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let hasToken = false

  for (let i = 0; i < command.length; i++) {
    const ch = command[i]
    if (quote) {
      if (ch === quote) quote = null
      else current += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
      hasToken = true
    } else if (ch === ' ' || ch === '\t') {
      if (hasToken) {
        tokens.push(current)
        current = ''
        hasToken = false
      }
    } else {
      current += ch
      hasToken = true
    }
  }
  if (hasToken) tokens.push(current)
  return tokens
}

export interface SpawnPlan {
  file: string
  args: string[]
}

/**
 * Resolve a raw command string into an executable + argument list.
 * On Windows a bare `claude` resolves to `claude.exe` via the OS PATH lookup
 * performed by the PTY layer.
 */
export function buildSpawnPlan(command: string): SpawnPlan {
  const tokens = tokenizeCommand((command ?? '').trim())
  if (tokens.length === 0) {
    throw new Error('Command is empty')
  }
  return { file: tokens[0], args: tokens.slice(1) }
}

/** Case-insensitive env lookup (Windows uses `Path`, `PATHEXT`, etc.). */
function getEnvVar(env: Record<string, string>, name: string): string | undefined {
  const lower = name.toLowerCase()
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === lower) return env[key]
  }
  return undefined
}

function isFile(p: string): boolean {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}

/**
 * Resolve a command name to a concrete executable path using PATH (+ PATHEXT on
 * Windows). node-pty on Windows does not perform PATHEXT resolution for a bare
 * command name, so `claude` would otherwise fail to spawn even though
 * `claude.exe` is on PATH. Returns null if nothing matches → command not found.
 */
export function resolveExecutable(
  file: string,
  env: Record<string, string>,
  cwd: string
): string | null {
  const isWin = process.platform === 'win32'
  const exts = isWin
    ? (getEnvVar(env, 'PATHEXT') || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)
    : ['']

  const candidatesFor = (base: string): string[] => {
    if (!isWin) return [base]
    const alreadyHasExt = exts.some((e) => base.toLowerCase().endsWith(e.toLowerCase()))
    // Try the PATHEXT variants (claude.cmd / .exe …) BEFORE the bare name: an
    // npm-installed CLI ships an extensionless Unix shell script alongside its
    // .cmd shim, and Windows CreateProcess cannot run the extensionless script
    // (it would throw "error code: 193"). The bare name stays last as a fallback
    // for a genuine extensionless PE binary.
    return alreadyHasExt ? [base] : [...exts.map((e) => base + e), base]
  }

  // Explicit path (absolute or contains a separator): resolve directly, with
  // relative paths anchored to the session's working directory.
  if (isAbsolute(file) || file.includes('/') || file.includes('\\')) {
    const base = isAbsolute(file) ? file : resolvePath(cwd, file)
    return candidatesFor(base).find(isFile) ?? null
  }

  // Bare name: search each PATH entry.
  const pathValue = getEnvVar(env, 'PATH') || ''
  for (const dir of pathValue.split(delimiter).filter(Boolean)) {
    const hit = candidatesFor(join(dir, file)).find(isFile)
    if (hit) return hit
  }
  return null
}

export interface LaunchPlan {
  file: string
  /** argv array, or a pre-escaped command-line string (node-pty accepts both). */
  args: string[] | string
}

/** Quote a single token for a cmd.exe command line, only when it needs it. */
function winQuoteArg(s: string): string {
  return s === '' || /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s
}

/** The lower-cased extension of a path's basename ('' if none). */
function extOf(p: string): string {
  const base = p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1)
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot).toLowerCase() : ''
}

/**
 * Turn a resolved executable + args into what node-pty should actually spawn.
 *
 * Windows `CreateProcess` (used by node-pty/conpty) can only launch real PE
 * executables. A `.cmd`/`.bat` is interpreted by cmd.exe and a `.ps1` by
 * PowerShell — handing either straight to node-pty throws "Cannot create
 * process, error code: 193" from its worker thread (which would crash the app).
 * So launch script shims through their interpreter. On non-Windows, or for a
 * real executable, pass through unchanged.
 */
export function resolveLaunch(
  executable: string,
  args: string[],
  env: Record<string, string>,
  cwd: string
): LaunchPlan {
  if (process.platform !== 'win32') return { file: executable, args }
  const ext = extOf(executable)

  if (ext === '.cmd' || ext === '.bat') {
    // `cmd /s /c "<...>"` strips exactly one enclosing quote pair before running
    // the rest verbatim, so wrap the whole (already per-token quoted) command in
    // one extra pair — this survives spaces in the script path or arguments.
    const comspec = getEnvVar(env, 'ComSpec') || 'cmd.exe'
    const inner = [executable, ...args].map(winQuoteArg).join(' ')
    return { file: comspec, args: `/d /s /c "${inner}"` }
  }

  if (ext === '.ps1') {
    const ps = resolveExecutable('powershell.exe', env, cwd) || 'powershell.exe'
    return {
      file: ps,
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', executable, ...args]
    }
  }

  return { file: executable, args }
}

export interface CwdCheck {
  ok: boolean
  /** The directory that will actually be used (falls back to the home dir). */
  dir: string
  error?: string
}

/**
 * Validate a working directory. Empty input falls back to the user's home
 * directory. Returns a structured result instead of throwing so callers can
 * surface a friendly error on the session.
 */
export function resolveCwd(cwd: string): CwdCheck {
  const dir = cwd && cwd.trim() ? cwd.trim() : homedir()
  try {
    if (!existsSync(dir)) {
      return { ok: false, dir, error: `Working directory does not exist: ${dir}` }
    }
    if (!statSync(dir).isDirectory()) {
      return { ok: false, dir, error: `Not a directory: ${dir}` }
    }
    return { ok: true, dir }
  } catch (err) {
    return { ok: false, dir, error: (err as Error).message }
  }
}
