/** Last 1-2 path segments of a working directory, for compact display. */
export function shortCwd(cwd: string): string {
  const parts = cwd.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean)
  if (parts.length <= 2) return cwd
  return '…/' + parts.slice(-2).join('/')
}

/** Project label = the final path segment (repo / folder name). */
export function projectName(cwd: string): string {
  const parts = cwd.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean)
  return parts[parts.length - 1] || cwd || 'unknown'
}

/** Rough token estimate from byte count (~4 bytes/token), e.g. "278", "1.2k". */
export function tokenEstimate(bytes: number): string {
  const t = bytes / 4
  return t >= 1000 ? (t / 1000).toFixed(1) + 'k' : String(Math.round(t))
}

/** Compact elapsed duration from milliseconds, e.g. "9s", "3m", "2h", "1d". */
export function shortDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

/** Human relative time; `now` is passed so it recomputes with the 1s tick. */
export function relativeTime(ts: number, now: number): string {
  if (!ts) return '—'
  const s = Math.max(0, Math.floor((now - ts) / 1000))
  if (s < 3) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}
