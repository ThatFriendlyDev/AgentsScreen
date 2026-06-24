import { app } from 'electron'
import { join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { SessionMeta, Settings } from '../../src/types/session'
import { DEFAULT_SETTINGS } from '../../src/types/session'
import type { WorkspaceLayout } from '../../src/types/workspace'
import { DEFAULT_LAYOUT, LAYOUT_MODES } from '../../src/types/workspace'

interface PersistShape {
  version: number
  sessions: SessionMeta[]
  settings: Settings
  layout: WorkspaceLayout
}

const FILE_NAME = 'agentscreens-state.json'

/**
 * Tiny JSON-file persistence for session metadata and app settings, stored in
 * Electron's per-user `userData` directory. Writes are debounced so rapid
 * status changes don't thrash the disk; `flush()` forces a synchronous write
 * (used on quit).
 */
export class Store {
  private file: string
  private data: PersistShape
  private saveTimer: NodeJS.Timeout | null = null

  constructor() {
    const dir = app.getPath('userData')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    this.file = join(dir, FILE_NAME)
    this.data = this.read()
  }

  private read(): PersistShape {
    try {
      if (existsSync(this.file)) {
        const raw = JSON.parse(readFileSync(this.file, 'utf8'))
        const rl = raw.layout ?? {}
        const layout: WorkspaceLayout = {
          mode: LAYOUT_MODES.includes(rl.mode) ? rl.mode : DEFAULT_LAYOUT.mode,
          panelIds: Array.isArray(rl.panelIds)
            ? rl.panelIds.filter((x: unknown) => typeof x === 'string')
            : [],
          focusedId: typeof rl.focusedId === 'string' ? rl.focusedId : null,
          gridColumns: Number.isFinite(rl.gridColumns) ? rl.gridColumns : 0,
          sidebarWidth: Number.isFinite(rl.sidebarWidth) ? rl.sidebarWidth : DEFAULT_LAYOUT.sidebarWidth,
          detailsWidth: Number.isFinite(rl.detailsWidth) ? rl.detailsWidth : DEFAULT_LAYOUT.detailsWidth,
          sphereTermHeight: Number.isFinite(rl.sphereTermHeight)
            ? rl.sphereTermHeight
            : DEFAULT_LAYOUT.sphereTermHeight
        }
        return {
          version: 1,
          sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
          settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
          layout
        }
      }
    } catch (err) {
      console.error('[store] Failed to read state, starting fresh:', err)
    }
    return {
      version: 1,
      sessions: [],
      settings: { ...DEFAULT_SETTINGS },
      layout: { ...DEFAULT_LAYOUT }
    }
  }

  getSessions(): SessionMeta[] {
    return this.data.sessions
  }

  getSettings(): Settings {
    return this.data.settings
  }

  setSessions(sessions: SessionMeta[]): void {
    this.data.sessions = sessions
    this.scheduleSave()
  }

  setSettings(patch: Partial<Settings>): Settings {
    this.data.settings = { ...this.data.settings, ...patch }
    this.scheduleSave()
    return this.data.settings
  }

  getLayout(): WorkspaceLayout {
    return this.data.layout
  }

  setLayout(patch: Partial<WorkspaceLayout>): WorkspaceLayout {
    this.data.layout = { ...this.data.layout, ...patch }
    this.scheduleSave()
    return this.data.layout
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.flush(), 250)
  }

  /** Write state to disk immediately. */
  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    try {
      writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8')
    } catch (err) {
      console.error('[store] Failed to persist state:', err)
    }
  }
}
