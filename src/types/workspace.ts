/**
 * Workspace / layout types shared between renderer state and persistence.
 */

/** The available workspace views. */
export type LayoutMode = 'dashboard' | 'grid' | 'focus' | 'split' | 'sphere' | 'logs'

export const LAYOUT_MODES: LayoutMode[] = [
  'dashboard',
  'grid',
  'focus',
  'split',
  'sphere',
  'logs'
]

/** Modes that mount real interactive xterm panels. */
export const TERMINAL_MODES: LayoutMode[] = ['grid', 'focus', 'split']

/**
 * Derived per-session activity, inferred from output timing + process status.
 * Used by dashboard cards and the sidebar.
 */
export type ActivityState =
  | 'active' // produced output very recently
  | 'waiting' // running but paused (likely waiting for input)
  | 'idle' // running but quiet for a while
  | 'starting' // running, no output yet
  | 'errored' // spawn failure / non-zero exit
  | 'exited' // exited on its own
  | 'stopped' // user-stopped / never started

/** Dashboard / sidebar quick filters. */
export type FilterKey = 'all' | 'running' | 'waiting' | 'errored' | 'pinned'

export const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'running', label: 'Running' },
  { key: 'waiting', label: 'Waiting' },
  { key: 'errored', label: 'Errored' },
  { key: 'pinned', label: 'Pinned' }
]

/** An entry in the Logs view event feed. */
export interface SessionEvent {
  id: string
  sessionId: string
  name: string
  color: string
  kind: 'created' | 'started' | 'stopped' | 'exited' | 'error'
  detail: string
  at: number
}

/**
 * Persisted workspace layout. Transient bits (a temporarily maximized panel,
 * multi-select) are intentionally NOT stored.
 */
export interface WorkspaceLayout {
  mode: LayoutMode
  /** Session ids placed in the workspace (the visible terminal panels). */
  panelIds: string[]
  focusedId: string | null
  /** Preferred grid column count; 0 = auto based on panel count. */
  gridColumns: number
  /** Resizable panel widths (px). */
  sidebarWidth: number
  detailsWidth: number
  /** Height (px) of the Sphere view's bottom terminal dock. */
  sphereTermHeight: number
}

export const DEFAULT_LAYOUT: WorkspaceLayout = {
  mode: 'dashboard',
  panelIds: [],
  focusedId: null,
  gridColumns: 0,
  sidebarWidth: 272,
  detailsWidth: 360,
  sphereTermHeight: 320
}
