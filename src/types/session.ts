/**
 * Domain types shared between the Electron main process and the renderer.
 * Keep this file dependency-free so it can be imported from either side.
 */

/** Lifecycle status of an agent session. */
export type SessionStatus = 'running' | 'stopped' | 'exited' | 'error'

/**
 * Persisted metadata for a single agent session. This is the shape stored on
 * disk and sent across IPC — it never contains the live PTY handle.
 */
export interface SessionMeta {
  id: string
  name: string
  /** Command line to run, e.g. "claude" or "claude --dangerously-skip-permissions". */
  command: string
  /** Absolute working directory the command runs in. */
  cwd: string
  /** Extra environment variables merged on top of the inherited environment. */
  env: Record<string, string>
  /** Whether the session should be started immediately when created. */
  autoStart: boolean
  status: SessionStatus
  createdAt: number
  lastActiveAt: number
  /** Exit code of the last run, if the process has exited. */
  exitCode: number | null
  /** Human-readable error (command not found, invalid cwd, etc.). */
  errorMessage: string | null
}

/** Input accepted when creating a new session. All fields optional → defaults applied. */
export interface CreateSessionInput {
  name?: string
  command?: string
  cwd?: string
  env?: Record<string, string>
  autoStart?: boolean
}

/** Fields that can be edited on an existing session. */
export interface UpdateSessionPatch {
  name?: string
  command?: string
  cwd?: string
  env?: Record<string, string>
  autoStart?: boolean
}

/** Application-wide settings, persisted locally. */
export interface Settings {
  /** Default command pre-filled in the New Session modal. */
  defaultCommand: string
  /** Default working directory pre-filled in the New Session modal. */
  defaultCwd: string
  fontSize: number
  fontFamily: string
  scrollback: number
  cursorBlink: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  defaultCommand: 'claude',
  defaultCwd: '',
  fontSize: 14,
  fontFamily: 'Cascadia Code, Consolas, "Courier New", monospace',
  scrollback: 5000,
  cursorBlink: true
}
