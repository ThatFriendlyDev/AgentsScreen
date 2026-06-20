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
    return alreadyHasExt ? [base] : [base, ...exts.map((e) => base + e)]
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
