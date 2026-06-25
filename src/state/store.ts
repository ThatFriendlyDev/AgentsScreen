import { create } from 'zustand'
import type {
  CreateSessionInput,
  SessionMeta,
  Settings,
  UpdateSessionPatch
} from '../types/session'
import { DEFAULT_SETTINGS } from '../types/session'
import type { FilterKey, LayoutMode, SessionEvent } from '../types/workspace'
import { TERMINAL_MODES } from '../types/workspace'
import { terminals } from './terminals'
import { activity } from './sessionActivity'

const api = window.agentAPI

export type SortKey = 'pinned' | 'name' | 'status' | 'recent'
/** Where a newly created session should appear. */
export type LayoutTarget = 'current' | 'grid' | 'background'

const MAX_EVENTS = 500

export interface ConfirmState {
  title: string
  body: string
  label: string
  onConfirm: () => void
}

interface AppState {
  // ---- data ----
  sessions: SessionMeta[]
  settings: Settings
  ready: boolean
  events: SessionEvent[]
  /** Bumped once per second to recompute time-based activity / "last active". */
  nowTick: number

  // ---- workspace layout ----
  mode: LayoutMode
  panelIds: string[]
  focusedId: string | null
  maximizedId: string | null
  gridColumns: number
  sidebarWidth: number
  detailsWidth: number
  sphereTermHeight: number
  /** Sessions that have a live terminal this run. */
  startedIds: Set<string>

  // ---- ui ----
  sidebarOpen: boolean
  newSessionOpen: boolean
  editSessionId: string | null
  settingsOpen: boolean
  paletteOpen: boolean
  logsOpen: boolean
  renamingId: string | null
  search: string
  sortKey: SortKey
  filter: FilterKey
  selectedIds: Set<string>
  /** Non-null when a confirm dialog should be shown. */
  confirm: ConfirmState | null
  /** Non-null when a toast should be shown. */
  toast: string | null

  // ---- lifecycle ----
  init(): Promise<void>
  applyStatus(meta: SessionMeta): void
  handleExit(id: string, exitCode: number): void
  tick(): void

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

  // ---- overlay actions ----
  showConfirm(state: ConfirmState): void
  closeConfirm(): void
  showToast(msg: string): void

  // ---- workspace actions ----
  setMode(mode: LayoutMode): void
  selectSession(id: string): void
  /** Clear focus + multi-selection (e.g. clicking empty space in the sphere). */
  deselect(): void
  focusSession(id: string): void
  focusSessionLarge(id: string): void
  openInWorkspace(id: string, target: LayoutTarget): void
  closePanel(id: string): void
  toggleMaximize(id: string): void
  setGridColumns(n: number): void
  setSidebarWidth(n: number): void
  setDetailsWidth(n: number): void
  setSphereTermHeight(n: number): void
  next(): void
  prev(): void
  focusSlot(index: number): void

  // ---- ui actions ----
  toggleSidebar(): void
  openNewSession(): void
  closeNewSession(): void
  openEditSession(id: string): void
  closeEditSession(): void
  openSettings(): void
  closeSettings(): void
  openPalette(): void
  closePalette(): void
  toggleLogs(): void
  closeLogs(): void
  setRenaming(id: string | null): void
  setSearch(q: string): void
  setSortKey(k: SortKey): void
  setFilter(f: FilterKey): void
  toggleSelected(id: string, additive: boolean): void
  clearSelection(): void
  saveSettings(patch: Partial<Settings>): Promise<void>
}

// ---- layout persistence (debounced) -------------------------------------
let layoutTimer: ReturnType<typeof setTimeout> | null = null

function writeLayout(): void {
  const s = useStore.getState()
  const ids = new Set(s.sessions.map((x) => x.id))
  const panelIds = s.panelIds.filter((id) => ids.has(id))
  // focusedId need not be a panel (Dashboard/Logs focus an unopened session);
  // keep it as long as the session still exists.
  const focusedId = s.focusedId && ids.has(s.focusedId) ? s.focusedId : (panelIds[0] ?? null)
  void api
    .setLayout({
      mode: s.mode,
      panelIds,
      focusedId,
      gridColumns: s.gridColumns,
      sidebarWidth: s.sidebarWidth,
      detailsWidth: s.detailsWidth,
      sphereTermHeight: s.sphereTermHeight
    })
    .catch((err) => console.error('persistLayout failed:', err))
}

function persistLayout(): void {
  if (layoutTimer) clearTimeout(layoutTimer)
  layoutTimer = setTimeout(writeLayout, 300)
}

export function flushLayout(): void {
  if (layoutTimer) {
    clearTimeout(layoutTimer)
    layoutTimer = null
  }
  writeLayout()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLayout)
}

// ---- event log helpers ---------------------------------------------------
function deriveEvent(prev: SessionMeta | undefined, meta: SessionMeta): SessionEvent | null {
  let kind: SessionEvent['kind'] | null = null
  let detail = ''
  if (!prev) {
    kind = 'created'
    detail = meta.command
  } else if (prev.status !== meta.status) {
    if (meta.status === 'running') kind = 'started'
    else if (meta.status === 'stopped') kind = 'stopped'
    else if (meta.status === 'exited') {
      kind = 'exited'
      detail = `exit code ${meta.exitCode ?? '?'}`
    } else if (meta.status === 'error') {
      kind = 'error'
      detail = meta.errorMessage ?? 'failed to start'
    }
  }
  if (!kind) return null
  return {
    id: crypto.randomUUID(),
    sessionId: meta.id,
    name: meta.name,
    color: meta.color,
    kind,
    detail,
    at: Date.now()
  }
}

/**
 * Ordered session ids for keyboard navigation: the open panels in terminal
 * modes, or all sessions (pinned-first, most-recent) in Dashboard/Logs.
 */
function navOrder(s: AppState): string[] {
  if (TERMINAL_MODES.includes(s.mode)) return s.panelIds
  return s.sessions
    .slice()
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return (
        Math.max(b.lastActiveAt, activity.lastOutputAt(b.id)) -
        Math.max(a.lastActiveAt, activity.lastOutputAt(a.id))
      )
    })
    .map((x) => x.id)
}

export const useStore = create<AppState>()((set, get) => ({
  sessions: [],
  settings: DEFAULT_SETTINGS,
  ready: false,
  events: [],
  nowTick: 0,

  mode: 'dashboard',
  panelIds: [],
  focusedId: null,
  maximizedId: null,
  gridColumns: 0,
  sidebarWidth: 272,
  detailsWidth: 360,
  sphereTermHeight: 320,
  startedIds: new Set(),

  sidebarOpen: true,
  newSessionOpen: false,
  editSessionId: null,
  settingsOpen: false,
  paletteOpen: false,
  logsOpen: false,
  renamingId: null,
  search: '',
  sortKey: 'pinned',
  filter: 'all',
  selectedIds: new Set(),
  confirm: null,
  toast: null,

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
    const startedIds = new Set(sessions.filter((s) => s.status === 'running').map((s) => s.id))
    set({
      sessions,
      settings,
      ready: true,
      mode: layout.mode ?? 'dashboard',
      panelIds,
      focusedId,
      gridColumns: layout.gridColumns ?? 0,
      sidebarWidth: layout.sidebarWidth ?? 272,
      detailsWidth: layout.detailsWidth ?? 360,
      sphereTermHeight: layout.sphereTermHeight ?? 320,
      startedIds
    })
    activity.setFocused(focusedId)
  },

  applyStatus(meta) {
    const prev = get().sessions.find((x) => x.id === meta.id)
    // Reset per-run byte counters when a session transitions into running so
    // the token estimate reflects this run (like PID / Started).
    if (meta.status === 'running' && prev?.status !== 'running') {
      activity.resetCounters(meta.id)
    }
    set((s) => {
      const sessions = prev
        ? s.sessions.map((x) => (x.id === meta.id ? meta : x))
        : [...s.sessions, meta]
      const startedIds = new Set(s.startedIds)
      if (meta.status === 'running') startedIds.add(meta.id)
      const ev = deriveEvent(prev, meta)
      const events = ev ? [ev, ...s.events].slice(0, MAX_EVENTS) : s.events
      return { sessions, startedIds, events }
    })
  },

  handleExit(id, exitCode) {
    terminals.writeSystem(id, `[process exited with code ${exitCode}]`)
  },

  tick() {
    set((s) => ({ nowTick: s.nowTick + 1 }))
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
    activity.dispose(id)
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
    activity.setFocused(f)
    if (f) terminals.focus(f)
    persistLayout()
  },

  requestRemove(id) {
    const session = get().sessions.find((s) => s.id === id)
    if (!session) return
    if (session.status === 'running') {
      get().showConfirm({
        title: `Delete “${session.name}”?`,
        body: 'This stops the running agent and discards its terminal output. This cannot be undone.',
        label: 'Delete session',
        onConfirm: () => void get().remove(id)
      })
      return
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
      get().openInWorkspace(meta.id, 'current')
      get().showToast('Duplicated session')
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
      get().showToast('Copied output')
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
      get().showToast('Opened directory')
    } catch (err) {
      console.error('openPath failed:', err)
    }
  },

  // ---- workspace actions ----
  setMode(mode) {
    set((s) => {
      // Focus mode renders the focused session as the big terminal — make sure
      // it is actually an open panel so the center can never diverge.
      if (mode === 'focus' && s.focusedId && !s.panelIds.includes(s.focusedId)) {
        return { mode, maximizedId: null, panelIds: [...s.panelIds, s.focusedId] }
      }
      return { mode, maximizedId: null }
    })
    persistLayout()
  },

  selectSession(id) {
    // Focus a session without forcing a mode change. In terminal modes it also
    // opens the session as a panel (and keeps it visible in split).
    set((s) => {
      const terminalMode = TERMINAL_MODES.includes(s.mode)
      let panelIds = s.panelIds
      if (terminalMode && !panelIds.includes(id)) panelIds = [...panelIds, id]
      if (s.mode === 'split' && panelIds.indexOf(id) >= 4) {
        panelIds = [id, ...panelIds.filter((x) => x !== id)]
      }
      return { panelIds, focusedId: id, maximizedId: null }
    })
    activity.setFocused(id)
    terminals.focus(id)
    persistLayout()
  },

  deselect() {
    // UI-only: clear focus highlight + multi-selection. Not persisted (a cleared
    // focus would otherwise be coerced back to panelIds[0] by writeLayout).
    set({ focusedId: null, selectedIds: new Set() })
    activity.setFocused(null)
  },

  focusSession(id) {
    // Bring a session into a terminal view and focus it (e.g. from the
    // dashboard "focus" action).
    set((s) => {
      let panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      const mode: LayoutMode = TERMINAL_MODES.includes(s.mode) ? s.mode : 'grid'
      if (mode === 'split' && panelIds.indexOf(id) >= 4) {
        panelIds = [id, ...panelIds.filter((x) => x !== id)]
      }
      return { panelIds, focusedId: id, mode, maximizedId: null }
    })
    activity.setFocused(id)
    terminals.focus(id)
    persistLayout()
  },

  focusSessionLarge(id) {
    set((s) => {
      const panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      return { panelIds, focusedId: id, mode: 'focus' as LayoutMode, maximizedId: null }
    })
    activity.setFocused(id)
    terminals.focus(id)
    persistLayout()
  },

  openInWorkspace(id, target) {
    if (target === 'background') {
      persistLayout()
      return
    }
    set((s) => {
      const panelIds = s.panelIds.includes(id) ? s.panelIds : [...s.panelIds, id]
      const mode: LayoutMode = target === 'grid' ? 'grid' : s.mode
      return { panelIds, focusedId: id, mode }
    })
    activity.setFocused(id)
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
    activity.setFocused(f)
    if (f) terminals.focus(f)
    persistLayout()
  },

  toggleMaximize(id) {
    set((s) => ({ maximizedId: s.maximizedId === id ? null : id }))
  },

  setGridColumns(n) {
    set({ gridColumns: Math.max(0, Math.min(6, Math.floor(n))) })
    persistLayout()
  },

  setSidebarWidth(n) {
    set({ sidebarWidth: Math.max(200, Math.min(520, Math.round(n))) })
    persistLayout()
  },

  setDetailsWidth(n) {
    set({ detailsWidth: Math.max(300, Math.min(680, Math.round(n))) })
    persistLayout()
  },
  setSphereTermHeight(n) {
    set({ sphereTermHeight: Math.max(140, Math.min(800, Math.round(n))) })
    persistLayout()
  },

  next() {
    const s = get()
    const order = navOrder(s)
    if (!order.length) return
    const idx = order.indexOf(s.focusedId ?? '')
    get().selectSession(order[(idx + 1 + order.length) % order.length])
  },

  prev() {
    const s = get()
    const order = navOrder(s)
    if (!order.length) return
    const idx = order.indexOf(s.focusedId ?? '')
    get().selectSession(order[(idx - 1 + order.length) % order.length])
  },

  focusSlot(index) {
    const id = navOrder(get())[index]
    if (id) get().selectSession(id)
  },

  // ---- ui actions ----
  toggleSidebar() {
    set((s) => ({ sidebarOpen: !s.sidebarOpen }))
  },
  openNewSession() {
    set({ newSessionOpen: true, paletteOpen: false })
  },
  closeNewSession() {
    set({ newSessionOpen: false })
  },
  openEditSession(id) {
    set({ editSessionId: id, paletteOpen: false })
  },
  closeEditSession() {
    set({ editSessionId: null })
  },
  openSettings() {
    set({ settingsOpen: true, paletteOpen: false })
  },
  closeSettings() {
    set({ settingsOpen: false })
  },
  openPalette() {
    set({ paletteOpen: true })
  },
  closePalette() {
    set({ paletteOpen: false })
  },
  toggleLogs() {
    set((s) => ({ logsOpen: !s.logsOpen }))
  },
  closeLogs() {
    set({ logsOpen: false })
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
  setFilter(f) {
    set({ filter: f })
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

  showConfirm(state) {
    set({ confirm: state })
  },
  closeConfirm() {
    set({ confirm: null })
  },

  showToast(msg) {
    set({ toast: msg })
    setTimeout(() => {
      // Only clear if the toast is still the same message to avoid race.
      if (useStore.getState().toast === msg) set({ toast: null })
    }, 2200)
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

/** True if the mode mounts real interactive terminals. */
export function isTerminalMode(mode: LayoutMode): boolean {
  return TERMINAL_MODES.includes(mode)
}
