import type { ActivityState } from '../types/workspace'
import type { SessionMeta } from '../types/session'

/** Output is "active" within this window of the last byte. */
const ACTIVE_MS = 1800
/** Beyond this with no output, a running session is considered idle. */
const IDLE_MS = 12000
/** Rolling preview buffer depth (lines). */
const MAX_LINES = 60
const EMPTY_HISTORY: readonly number[] = Object.freeze([])

interface Meta {
  lastOutputAt: number
  unread: number
  bytes: number
  /** Visible output bytes (escape/control sequences stripped) for the estimate. */
  printableBytes: number
  /** Bytes the user has typed into this session (for token estimate). */
  inputBytes: number
  /** Per-second output-byte deltas, for the activity sparkline. */
  history: number[]
  lastSampledBytes: number
  /** Completed lines (most recent last), for the lightweight preview. */
  lines: string[]
  /** The in-progress line + cursor column (handles \r overwrites). */
  cur: string
  col: number
  /** A trailing escape sequence split across chunks, carried to the next chunk. */
  pending: string
}

/**
 * Length of a trailing INCOMPLETE escape sequence in `s` (0 if none), so it can
 * be carried to the next chunk instead of leaking as visible garbage. Bounded.
 */
function trailingPartialEscape(s: string): number {
  const k = s.lastIndexOf('\x1b')
  if (k === -1) return 0
  const tail = s.slice(k)
  if (tail.length === 1) return 1 // lone ESC
  const c1 = tail[1]
  if (c1 === '[') {
    if (/^\x1b\[[0-9;?]*[ -/]*[@-~]/.test(tail)) return 0 // complete CSI
    return Math.min(tail.length, 64) // incomplete CSI
  }
  if (c1 === ']') {
    if (/\x07|\x1b\\/.test(tail)) return 0 // terminated OSC
    return Math.min(tail.length, 256) // incomplete OSC
  }
  if (/^\x1b[@-Z\\-_]/.test(tail)) return 0 // complete single-char escape
  return Math.min(tail.length, 4)
}

/**
 * Tracks lightweight per-session output activity (last output time, unread
 * count, total bytes) without putting high-frequency PTY output into React
 * state. Subscribers are notified at most once per animation frame, so a burst
 * of output coalesces into a single re-render — no re-render storms.
 */
class SessionActivity {
  private map = new Map<string, Meta>()
  private listeners = new Map<string, Set<() => void>>()
  private dirty = new Set<string>()
  private scheduled = false
  private focusedId: string | null = null

  private ensure(id: string): Meta {
    let m = this.map.get(id)
    if (!m) {
      m = {
        lastOutputAt: 0,
        unread: 0,
        bytes: 0,
        printableBytes: 0,
        inputBytes: 0,
        history: [],
        lastSampledBytes: 0,
        lines: [],
        cur: '',
        col: 0,
        pending: ''
      }
      this.map.set(id, m)
    }
    return m
  }

  /** Record a chunk of PTY output for a session. */
  ingest(id: string, data: string): void {
    const m = this.ensure(id)
    m.lastOutputAt = Date.now()
    m.bytes += data.length
    // Only accrue an unread badge against an actually-focused session, so a
    // "deselect" (focusedId = null) doesn't mark every session unread.
    if (this.focusedId !== null && id !== this.focusedId) m.unread += 1
    this.appendOutput(m, data)
    this.notify(id)
  }

  /**
   * Fold raw PTY output into a rolling plain-text line buffer for previews.
   * Strips escape/control sequences and honors \n, \r (overwrite), and
   * backspace — enough for a readable log tail without a terminal emulator.
   */
  private appendOutput(m: Meta, data: string): void {
    // Re-attach any escape sequence that was split across the previous chunk,
    // and hold back a new trailing partial so it isn't stripped as garbage.
    let input = m.pending + data
    m.pending = ''
    const partial = trailingPartialEscape(input)
    if (partial > 0) {
      m.pending = input.slice(input.length - partial)
      input = input.slice(0, input.length - partial)
    }

    const clean = input
      .replace(/\x1b\][\s\S]*?(?:\x07|\x1b\\)/g, '') // OSC (e.g. window title)
      .replace(/\x1b[@-Z\\-_]/g, '') // single-char escapes (e.g. ESC( )
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '') // CSI (colors, cursor moves)
      .replace(/\t/g, '  ')

    m.printableBytes += clean.length
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i]
      const code = clean.charCodeAt(i)
      if (ch === '\n') {
        m.lines.push(m.cur)
        m.cur = ''
        m.col = 0
        if (m.lines.length > MAX_LINES) m.lines.shift()
      } else if (ch === '\r') {
        m.col = 0
      } else if (code === 8) {
        if (m.col > 0) m.col--
      } else if (code < 32) {
        // drop remaining control characters
      } else {
        // Fast path: appending at the end (the common case) avoids rebuilding
        // the whole string, keeping ingestion near-linear.
        if (m.col === m.cur.length) m.cur += ch
        else if (m.col > m.cur.length) m.cur = m.cur.padEnd(m.col) + ch
        else m.cur = m.cur.slice(0, m.col) + ch + m.cur.slice(m.col + 1)
        m.col++
        // Bound a pathological line that never receives a newline.
        if (m.cur.length > 4000) {
          m.cur = m.cur.slice(-2000)
          m.col = m.cur.length
        }
      }
    }
  }

  /** Last `max` preview lines (including the in-progress line). */
  getLines(id: string, max: number): string[] {
    const m = this.map.get(id)
    if (!m) return []
    const all = m.cur ? [...m.lines, m.cur] : m.lines
    return all.slice(-max)
  }

  /** Set the focused session; clears its unread badge. */
  setFocused(id: string | null): void {
    this.focusedId = id
    if (id) {
      const m = this.map.get(id)
      if (m && m.unread) {
        m.unread = 0
        this.notify(id)
      }
    }
  }

  unread(id: string): number {
    return this.map.get(id)?.unread ?? 0
  }
  lastOutputAt(id: string): number {
    return this.map.get(id)?.lastOutputAt ?? 0
  }
  bytes(id: string): number {
    return this.map.get(id)?.bytes ?? 0
  }
  inputBytes(id: string): number {
    return this.map.get(id)?.inputBytes ?? 0
  }
  printableBytes(id: string): number {
    return this.map.get(id)?.printableBytes ?? 0
  }

  /** Record bytes the user typed into a session (for the token estimate). */
  recordInput(id: string, len: number): void {
    this.ensure(id).inputBytes += len
  }

  /** Reset per-run counters (called when a session (re)starts) — keeps history. */
  resetCounters(id: string): void {
    const m = this.map.get(id)
    if (m) {
      m.bytes = 0
      m.printableBytes = 0
      m.inputBytes = 0
      m.lastSampledBytes = 0
    }
  }

  /** Per-second output-byte history for the sparkline (most recent last). */
  history(id: string): readonly number[] {
    return this.map.get(id)?.history ?? EMPTY_HISTORY
  }

  /** Snapshot output rate into each session's history ring (call ~1×/second). */
  sample(): void {
    for (const m of this.map.values()) {
      const delta = m.bytes - m.lastSampledBytes
      m.lastSampledBytes = m.bytes
      m.history.push(delta)
      if (m.history.length > 40) m.history.shift()
    }
  }

  subscribe(id: string, cb: () => void): () => void {
    let set = this.listeners.get(id)
    if (!set) {
      set = new Set()
      this.listeners.set(id, set)
    }
    set.add(cb)
    return () => set!.delete(cb)
  }

  dispose(id: string): void {
    this.map.delete(id)
    this.listeners.delete(id)
    this.dirty.delete(id)
  }

  private notify(id: string): void {
    this.dirty.add(id)
    if (this.scheduled) return
    this.scheduled = true
    // Coalesce bursts to ~10fps so heavy output never causes a re-render storm.
    setTimeout(() => {
      this.scheduled = false
      const ids = this.dirty
      this.dirty = new Set()
      for (const sid of ids) this.listeners.get(sid)?.forEach((cb) => cb())
    }, 100)
  }
}

export const activity = new SessionActivity()

/** Derive a session's activity state from its status and output timing. */
export function deriveActivity(
  session: SessionMeta,
  lastOutputAt: number,
  now: number,
  idleMs = IDLE_MS
): ActivityState {
  if (session.status === 'error') return 'errored'
  if (session.status === 'exited') return 'exited'
  if (session.status === 'stopped') return 'stopped'
  // running:
  if (!lastOutputAt) return 'starting'
  const dt = now - lastOutputAt
  if (dt < ACTIVE_MS) return 'active'
  if (dt < idleMs) return 'waiting'
  return 'idle'
}

export const ACTIVITY_META: Record<ActivityState, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'act-active' },
  waiting: { label: 'Waiting', cls: 'act-waiting' },
  idle: { label: 'Idle', cls: 'act-idle' },
  starting: { label: 'Starting', cls: 'act-starting' },
  errored: { label: 'Error', cls: 'act-errored' },
  exited: { label: 'Exited', cls: 'act-exited' },
  stopped: { label: 'Stopped', cls: 'act-stopped' }
}
