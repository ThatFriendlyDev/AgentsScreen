import { create } from 'zustand'
import type {
  CreateSessionInput,
  SessionMeta,
  Settings,
  UpdateSessionPatch
} from '../types/session'
import { DEFAULT_SETTINGS } from '../types/session'
import { terminals } from './terminals'

const api = window.agentAPI

interface AppState {
  sessions: SessionMeta[]
  activeId: string | null
  settings: Settings
  /** Sessions that have (or had) a live terminal pane this app run. */
  startedIds: Set<string>
  ready: boolean
  newSessionOpen: boolean
  settingsOpen: boolean
  /** Session currently being renamed inline in the sidebar. */
  renamingId: string | null

  init(): Promise<void>

  // Event-driven mutations (from main-process pushes)
  applyStatus(meta: SessionMeta): void
  handleExit(id: string, exitCode: number): void

  // Selection / navigation
  setActive(id: string): void
  next(): void
  prev(): void

  // Session lifecycle
  createSession(input: CreateSessionInput): Promise<SessionMeta | null>
  start(id: string): Promise<void>
  stop(id: string): Promise<void>
  restart(id: string): Promise<void>
  remove(id: string): Promise<void>
  /** Remove with a confirmation prompt when a running agent would be lost. */
  requestRemove(id: string): void
  rename(id: string, name: string): Promise<void>
  duplicate(id: string): Promise<void>
  update(id: string, patch: UpdateSessionPatch): Promise<void>

  // Terminal-bound actions
  clearTerminal(id?: string): void
  copyOutput(id?: string): Promise<void>
  openCwd(id?: string): Promise<void>

  // UI
  openNewSession(): void
  closeNewSession(): void
  openSettings(): void
  closeSettings(): void
  setRenaming(id: string | null): void
  saveSettings(patch: Partial<Settings>): Promise<void>
}

export const useStore = create<AppState>()((set, get) => ({
  sessions: [],
  activeId: null,
  settings: DEFAULT_SETTINGS,
  startedIds: new Set(),
  ready: false,
  newSessionOpen: false,
  settingsOpen: false,
  renamingId: null,

  async init() {
    const [sessions, settings] = await Promise.all([api.listSessions(), api.getSettings()])
    // If the renderer reloaded while sessions are still running in the main
    // process, re-attach panes to them so output keeps flowing. On a fresh
    // launch persisted sessions load as `stopped`, so this set is empty and
    // nothing is auto-started.
    const startedIds = new Set(sessions.filter((s) => s.status === 'running').map((s) => s.id))
    set({
      sessions,
      settings,
      ready: true,
      startedIds,
      activeId: sessions[0]?.id ?? null
    })
  },

  applyStatus(meta) {
    set((s) => {
      const exists = s.sessions.some((x) => x.id === meta.id)
      const sessions = exists
        ? s.sessions.map((x) => (x.id === meta.id ? meta : x))
        : [...s.sessions, meta]
      const startedIds = new Set(s.startedIds)
      // A running session needs a terminal pane; once started it keeps the pane
      // (with scrollback) through stop/exit until explicitly removed.
      if (meta.status === 'running') startedIds.add(meta.id)
      return {
        sessions,
        startedIds,
        activeId: s.activeId ?? meta.id
      }
    })
  },

  handleExit(id, exitCode) {
    terminals.writeSystem(id, `[process exited with code ${exitCode}]`)
  },

  setActive(id) {
    set({ activeId: id })
  },

  next() {
    const { sessions, activeId } = get()
    if (sessions.length === 0) return
    const idx = sessions.findIndex((s) => s.id === activeId)
    const nextIdx = (idx + 1 + sessions.length) % sessions.length
    set({ activeId: sessions[nextIdx].id })
  },

  prev() {
    const { sessions, activeId } = get()
    if (sessions.length === 0) return
    const idx = sessions.findIndex((s) => s.id === activeId)
    const prevIdx = (idx - 1 + sessions.length) % sessions.length
    set({ activeId: sessions[prevIdx].id })
  },

  async createSession(input) {
    try {
      const meta = await api.createSession(input)
      get().applyStatus(meta)
      set({ activeId: meta.id, newSessionOpen: false })
      return meta
    } catch (err) {
      console.error('createSession failed:', err)
      return null
    }
  },

  async start(id) {
    try {
      const meta = await api.startSession(id)
      get().applyStatus(meta)
    } catch (err) {
      console.error('start failed:', err)
    }
  },

  async stop(id) {
    try {
      const meta = await api.stopSession(id)
      get().applyStatus(meta)
    } catch (err) {
      console.error('stop failed:', err)
    }
  },

  async restart(id) {
    try {
      terminals.writeSystem(id, '[restarting…]')
      const meta = await api.restartSession(id)
      get().applyStatus(meta)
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
      const startedIds = new Set(s.startedIds)
      startedIds.delete(id)
      let activeId = s.activeId
      if (activeId === id) {
        activeId = sessions[0]?.id ?? null
      }
      return { sessions, startedIds, activeId }
    })
  },

  requestRemove(id) {
    const session = get().sessions.find((s) => s.id === id)
    if (!session) return
    // Removal is destructive: it kills the agent and discards scrollback.
    // Confirm only when there is a running process to lose; stopped/exited
    // sessions are removed without friction.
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
      const meta = await api.renameSession(id, name)
      get().applyStatus(meta)
    } catch (err) {
      console.error('rename failed:', err)
    }
    set({ renamingId: null })
  },

  async duplicate(id) {
    try {
      const meta = await api.duplicateSession(id)
      get().applyStatus(meta)
      set({ activeId: meta.id })
    } catch (err) {
      console.error('duplicate failed:', err)
    }
  },

  async update(id, patch) {
    try {
      const meta = await api.updateSession(id, patch)
      get().applyStatus(meta)
    } catch (err) {
      console.error('update failed:', err)
    }
  },

  clearTerminal(id) {
    const target = id ?? get().activeId
    if (target) terminals.clear(target)
  },

  async copyOutput(id) {
    const target = id ?? get().activeId
    if (!target) return
    const text = terminals.getText(target)
    try {
      await navigator.clipboard.writeText(text)
    } catch (err) {
      console.error('copyOutput failed:', err)
    }
  },

  async openCwd(id) {
    const target = id ?? get().activeId
    if (!target) return
    const session = get().sessions.find((s) => s.id === target)
    if (!session) return
    try {
      await api.openPath(session.cwd)
    } catch (err) {
      console.error('openPath failed:', err)
    }
  },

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

  async saveSettings(patch) {
    try {
      const settings = await api.setSettings(patch)
      set({ settings })
    } catch (err) {
      console.error('saveSettings failed:', err)
    }
  }
}))
