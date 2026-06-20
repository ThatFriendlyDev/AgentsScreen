/**
 * Workspace / layout types shared between renderer state and persistence.
 */

import type { SessionMeta } from './session'

/** The available workspace layout modes. */
export type LayoutMode = 'grid' | 'focus' | 'split' | 'overview' | 'sphere'

export const LAYOUT_MODES: LayoutMode[] = ['grid', 'focus', 'split', 'overview', 'sphere']

/**
 * Persisted workspace layout. Transient bits (multi-select, a temporarily
 * maximized panel) are intentionally NOT stored — only durable preferences.
 */
export interface WorkspaceLayout {
  mode: LayoutMode
  /** Session ids currently placed in the workspace (the visible panels). */
  panelIds: string[]
  /** The focused/active session id (keyboard target, highlighted in sphere). */
  focusedId: string | null
  /** Whether the mini 3D navigator overlay is shown in non-sphere modes. */
  sphereVisible: boolean
  /** Preferred grid column count; 0 = auto based on panel count. */
  gridColumns: number
}

export const DEFAULT_LAYOUT: WorkspaceLayout = {
  mode: 'grid',
  panelIds: [],
  focusedId: null,
  sphereVisible: false,
  gridColumns: 0
}

/**
 * A session projected onto the 3D sphere navigator: its metadata plus a unit
 * position on the sphere surface.
 */
export interface SphereNode {
  session: SessionMeta
  position: [number, number, number]
}
