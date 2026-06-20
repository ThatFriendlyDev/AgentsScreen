import { create } from 'zustand'
import type {
  CreateSessionInput,
  SessionMeta,
  Settings,
  UpdateSessionPatch
} from '../types/session'
import { DEFAULT_SETTINGS } from '../types/session'
import type { LayoutMode } from '../types/workspace'
import { terminals } from './terminals'

const api = window.agentAPI

export type SortKey = 'pinned' | 'name' | 'status' | 'recent'
/** Where a newly created session should appear. */
export type LayoutTarget = 'current' | 'grid' | 'background'

interface AppState {
  // ---- data ----
  sessions: SessionMeta[]
  settings: Settings
  ready: boolean

  // ---- workspace layout ----
  mode: LayoutMode
  panelIds: string[]
  focusedId: string | null
  maximizedId: string | null
  sphereVisible: boolean
  gridColumns: number
  /** Sessions that have a live terminal this run (for placeholder vs terminal). */
  startedIds: Set<string>

  // ---- ui ----
  newSessionOpen: boolean
  settingsOpen: boolean
  renamingId: string | null
  search: string
  sortKey: SortKey
  selectedIds: Set<string>

  // ---- lifecycle ----
  init(): Promise<void>
  applyStatus(meta: SessionMeta): void
  handleExit(id: string, exitCode: number): void

  // ---- session actions ----
  createSession(input: CreateSessionInput, target: LayoutTarget): Promise<void>
  start(id: string): Promise<void>
  stop(id: string): Promise<void>
  restart(id: string): Promise<void>
  remove(id: string): Promise<void>
  requestRemove(id: string): void
  rename(id: string, name: string): Promise<void>
  duplicate(id: string): Promise<void>
  update(id: string, patch: UpdateSessionPatch): Promise<void>
  setColor(id: string, color: string): Promise<void>
  togglePin(id: string): Promise<void>
  clearTerminal(id?: string): void
  copyOutput(id?: string): Promise<void>
  openCwd(id?: string): Promise<void>

  // ---- workspace actions ----
  setMode(mode: LayoutMode): void
  /** Focus a session without forcing a layout-mode change (sidebar / cycling). */
  selectSession(id: string): void
  focusSession(id: string): void
  focusSessionLarge(id: string): void
  openInWorkspace(id: string, target: LayoutTarget): void
  closePanel(id: string): void
  setMaximized(id: string | null): void
  toggleMaximize(id: string): void
  toggleSphere(): void
  setGridColumns(n: number): void
  next(): void
  prev(): void
  focusSlot(index: number): void

  // ---- ui actions ----
  openNewSession(): void
  closeNewSession(): void
  openSettings(): void
  closeSettings(): void
  setRenaming(id: string | null): void
  setSearch(q: string): void
  setSortKey(k: SortKey): void
  toggleSelected(id: string, additive: boolean): void
  clearSelection(): void
  saveSettings(patch: Partial<Settings>): Promise<void>
}

const TERMINAL_MODES: LayoutMode[] = ['grid', 'focus', 'split']

// Debounced persistence of the durable layout bits.
let layoutTimer: ReturnType<typeof setTimeout> | null = null

function writeLayout(): void {
  const s = useStore.getState()
  // Normalize before writing: never persist panel ids for sessions that no
  // longer exist, and keep focusedId inside the panel set.
  const ids = new Set(s.sessions.map((x) => x.id))
  const panelIds = s.panelIds.filter((id) => ids.has(id))
  const focusedId =
    s.focusedId && panelIds.includes(s.focusedId) ? s.focusedId : (panelIds[0] ?? null)
  void api
    .setLayout({
      mode: s.mode,
      panelIds,
      focusedId,
      sphereVisible: s.sphereVisible,
      gridColumns: s.gridColumns
    })
    .catch((err) => console.error('persistLayout failed:', err))
}

function persistLayout(): void {
  if (layoutTimer) clearTimeout(layoutTimer)
  layoutTimer = setTimeout(writeLayout, 300)
}

/** Flush any pending layout immediately (e.g. when the window is closing). */
export function flushLayout(): void {
  if (layoutTimer) {
    clearTimeout(layoutTimer)
    layoutTimer = null
  }
  writeLayout()
}

// Ensure the latest layout reaches the main process even on a quick quit.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLayout)
}

export const useStore = create<AppState>()((set, get) => ({
  sessions: [],
  settings: DEFAULT_SETTINGS,
  ready: false,

  mode: 'grid',
  panelIds: [],
  focusedId: null,
  maximizedId: null,
  sphereVisible: false,
  gridColumns: 0,
  startedIds: new Set(),

  newSessionOpen: false,
  settingsOpen: false,
  renamingId: null,
  search: '',
  sortKey: 'pinned',
  selectedIds: new Set(),

  async init() {
    const [sessions, settings, layout] = await Promise.all([
      api.listSessions(),
      api.getSettings(),
      api.getLayout()
    ])
    const ids = new Set(sessions.map((s) => s.id))
    const panelIds = (layout.panelIds ?? []).filter((id) => ids.has(id))
    const focusedId =
      layout.focusedId && ids.has(layout.focusedId)
        ? layout.focusedId
        : (panelIds[0] ?? sessions[0]?.id ?? null)
    // After a renderer reload, re-attach terminals to still-running sessions.
    const startedIds = new Set(sessions.filter((s) => s.status === 'running').map((s) => s.id))
    set({
      sessions,
      settings,
      ready: true,
      mode: layout.mode ?? 'grid',
      panelIds,
      focusedId,
      sphereVisible: Boolean(layout.sphereVisible),
      gridColumns: layout.gridColumns ?? 0,
      startedIds
    })
  },

  applyStatus(meta) {
    set((s) => {
      const exists = s.sessions.some((x) => x.id === meta.id)
      const sessions = exists
        ? s.sessions.map((x) => (x.id === meta.id ? meta : x))
        : [...s.sessions, meta]
      const startedIds = new Set(s.startedIds)
      if (meta.status === 'running') startedIds.add(meta.id)
      // Focus is owned by openInWorkspace / select / focus actions — a status
      // event (incl. a background-created session) must not steal it.
      return { sessions, startedIds }
    })
  },

  handleExit(id, exitCode) {
    terminals.writeSystem(id, `[process exited with code ${exitCode}]`)
  },

  // ---- session actions ----
  async createSession(input, target) {
    try {
      const meta = await api.createSession(input)
      get().applyStatus(meta)
      get().openInWorkspace(meta.id, target)
      set({ newSessionOpen: false })
    } catch (err) {
      console.error('createSession failed:', err)
    }
  },

  async start(id) {
    try {
      get().applyStatus(await api.startSession(id))
    } catch (err) {
      console.error('start failed:', err)
    }
  },

  async stop(id) {
    try {
      get().applyStatus(await api.stopSession(id))
    } catch (err) {
      console.error('stop failed:', err)
    }
  },

  async restart(id) {
    try {
      terminals.writeSystem(id, '[restarting…]')
      get().applyStatus(await api.restartSession(id))
    } catch (err) {
      console.error('restart failed:', err)
    }
  },

  async remove(id) {
    try {
      await api.removeSession(id)
    } catch (err) {
      console.error('remove failed:', err)
    }
    terminals.dispose(id)
    set((s) => {
      const sessions = s.sessions.filter((x) => x.id !== id)
      const panelIds = s.panelIds.filter((x) => x !== id)
      const startedIds = new Set(s.startedIds)
      startedIds.delete(id)
      const selectedIds = new Set(s.selectedIds)
      selectedIds.delete(id)
      const focusedId =
        s.focusedId === id ? (panelIds[panelIds.length - 1] ?? null) : s.focusedId
      const maximizedId = s.maximizedId === id ? null : s.maximizedId
      return { sessions, panelIds, startedIds, selectedIds, focusedId, maximizedId }
    })
    const f = get().focusedId
    if (f) terminals.focus(f)
    persistLayout()
  },

  requestRemove(id) {
    const session = get().sessions.find((s) => s.id === id)
    if (!session) return
    if (session.status === 'running') {
      const ok = window.confirm(
        `Remove “${session.name}”?\n\nThis stops the running agent and discards its terminal output. This cannot be undone.`
      )
      if (!ok) return
    }
    void get().remove(id)
  },

  async rename(id, name) {
    try {
      get().applyStatus(await api.renameSession(id, name))
    } catch (err) {
      console.error('rename failed:', err)
    }
    set({ renamingId: null })
  },

  async duplicate(id) {
    try {
      const meta = await api.duplicateSession(id)
      get().applyStatus(meta)
      get().openInWorkspace(meta.id, 'grid')
    } catch (err) {
      console.error('duplicate failed:', err)
    }
  },

  async update(id, patch) {
    try {
      get().applyStatus(await api.updateSession(id, patch))
    } catch (err) {
      console.error('update failed:', err)
    }
  },

  async setColor(id, color) {
    await get().update(id, { color })
  },

  async togglePin(id) {
    const s = get().sessions.find((x) => x.id === id)
    if (s) await get().update(id, { pinned: !s.pinned })
  },

  clearTerminal(id) {
    const target = id ?? get().focusedId
    if (target) terminals.clear(target)
  },

  async copyOutput(id) {
    const target = id ?? get().focusedId
    if (!target) return
    try {
      await navigator.clipboard.writeText(terminals.getText(target))
    } catch (err) {
      console.error('copyOutput failed:', err)
    }
  },

  async openCwd(id) {
    const target = id ?? get().focusedId
    const session = get().sessions.find((s) => s.id === target)
    if (!session) return
    try {
      await api.openPath(session.cwd)
    } catch (err) {
      console.error('openPath failed:', err)
    }
  },

  // ---- workspace actions ----
  setMode(mode) {
    set({ mode, maximizedId: null })
    persistLayout()
  },

  selectSession(id) {
    // Focus a session and ensure it is open in the workspace, but DON'T change
    // the layout mode (so clicking a sidebar row while in Sphere/Overview just
    // highlights it rather than yanking you into Grid).
    set((s) => {
      let panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      // Split renders only the first 4 panels — keep the focus target visible.
      if (s.mode === 'split' && panelIds.indexOf(id) >= 4) {
        panelIds = [id, ...panelIds.filter((x) => x !== id)]
      }
      return { panelIds, focusedId: id, maximizedId: null }
    })
    terminals.focus(id)
    persistLayout()
  },

  focusSession(id) {
    set((s) => {
      let panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      const mode: LayoutMode = s.mode === 'sphere' || s.mode === 'overview' ? 'grid' : s.mode
      if (mode === 'split' && panelIds.indexOf(id) >= 4) {
        panelIds = [id, ...panelIds.filter((x) => x !== id)]
      }
      return { panelIds, focusedId: id, mode, maximizedId: null }
    })
    terminals.focus(id)
    persistLayout()
  },

  focusSessionLarge(id) {
    set((s) => {
      const panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      return { panelIds, focusedId: id, mode: 'focus' as LayoutMode, maximizedId: null }
    })
    terminals.focus(id)
    persistLayout()
  },

  openInWorkspace(id, target) {
    if (target === 'background') {
      // Keep it out of the visible panels; do not change the workspace.
      persistLayout()
      return
    }
    set((s) => {
      const panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      const mode: LayoutMode =
        target === 'current' && (s.mode === 'sphere' || s.mode === 'overview')
          ? 'grid'
          : s.mode
      return { panelIds, focusedId: id, mode }
    })
    persistLayout()
  },

  closePanel(id) {
    set((s) => {
      const panelIds = s.panelIds.filter((x) => x !== id)
      const focusedId =
        s.focusedId === id ? (panelIds[panelIds.length - 1] ?? null) : s.focusedId
      const maximizedId = s.maximizedId === id ? null : s.maximizedId
      return { panelIds, focusedId, maximizedId }
    })
    const f = get().focusedId
    if (f) terminals.focus(f)
    persistLayout()
  },

  setMaximized(id) {
    set({ maximizedId: id })
  },

  toggleMaximize(id) {
    set((s) => ({ maximizedId: s.maximizedId === id ? null : id }))
  },

  toggleSphere() {
    set((s) => ({ sphereVisible: !s.sphereVisible }))
    persistLayout()
  },

  setGridColumns(n) {
    set({ gridColumns: Math.max(0, Math.min(6, Math.floor(n))) })
    persistLayout()
  },

  next() {
    // Cycle focus among the OPEN panels only (no surprise appends / mode flips).
    const { panelIds, focusedId } = get()
    if (!panelIds.length) return
    const idx = panelIds.indexOf(focusedId ?? '')
    get().selectSession(panelIds[(idx + 1 + panelIds.length) % panelIds.length])
  },

  prev() {
    const { panelIds, focusedId } = get()
    if (!panelIds.length) return
    const idx = panelIds.indexOf(focusedId ?? '')
    get().selectSession(panelIds[(idx - 1 + panelIds.length) % panelIds.length])
  },

  focusSlot(index) {
    const id = get().panelIds[index]
    if (id) get().selectSession(id)
  },

  // ---- ui actions ----
  openNewSession() {
    set({ newSessionOpen: true })
  },
  closeNewSession() {
    set({ newSessionOpen: false })
  },
  openSettings() {
    set({ settingsOpen: true })
  },
  closeSettings() {
    set({ settingsOpen: false })
  },
  setRenaming(id) {
    set({ renamingId: id })
  },
  setSearch(q) {
    set({ search: q })
  },
  setSortKey(k) {
    set({ sortKey: k })
  },
  toggleSelected(id, additive) {
    set((s) => {
      const selectedIds = additive ? new Set(s.selectedIds) : new Set<string>()
      if (selectedIds.has(id)) selectedIds.delete(id)
      else selectedIds.add(id)
      return { selectedIds }
    })
  },
  clearSelection() {
    set({ selectedIds: new Set() })
  },

  async saveSettings(patch) {
    try {
      const settings = await api.setSettings(patch)
      set({ settings })
      terminals.applyOptionsAll(settings)
    } catch (err) {
      console.error('saveSettings failed:', err)
    }
  }
}))

/** Mode helper exported for components. */
export function isTerminalMode(mode: LayoutMode): boolean {
  return TERMINAL_MODES.includes(mode)
}
