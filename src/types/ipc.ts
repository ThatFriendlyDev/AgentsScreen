/**
 * IPC contract shared between the main process and the renderer.
 *
 * `IPC` holds the channel names (single source of truth, used by both the
 * `ipcMain` handlers and the preload bridge). `AgentAPI` is the typed surface
 * exposed to the renderer on `window.agentAPI` by the preload script.
 */

import type {
  CreateSessionInput,
  SessionMeta,
  Settings,
  UpdateSessionPatch
} from './session'
import type { WorkspaceLayout } from './workspace'

export const IPC = {
  // Request/response (ipcRenderer.invoke -> ipcMain.handle)
  SESSIONS_LIST: 'sessions:list',
  SESSIONS_CREATE: 'sessions:create',
  SESSIONS_START: 'sessions:start',
  SESSIONS_STOP: 'sessions:stop',
  SESSIONS_RESTART: 'sessions:restart',
  SESSIONS_REMOVE: 'sessions:remove',
  SESSIONS_RENAME: 'sessions:rename',
  SESSIONS_DUPLICATE: 'sessions:duplicate',
  SESSIONS_UPDATE: 'sessions:update',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  LAYOUT_GET: 'layout:get',
  LAYOUT_SET: 'layout:set',
  DIALOG_SELECT_DIR: 'dialog:selectDirectory',
  VALIDATE_DIR: 'fs:validateDir',
  SHELL_OPEN_PATH: 'shell:openPath',

  // Fire-and-forget renderer -> main (ipcRenderer.send -> ipcMain.on)
  PTY_WRITE: 'pty:write',
  PTY_RESIZE: 'pty:resize',

  // Push main -> renderer (webContents.send -> ipcRenderer.on)
  PTY_DATA: 'pty:data',
  PTY_EXIT: 'pty:exit',
  SESSION_STATUS: 'session:status',
  MENU_ACTION: 'menu:action'
} as const

export interface PtyDataEvent {
  id: string
  data: string
}

export interface PtyExitEvent {
  id: string
  exitCode: number
  signal?: number
}

export interface DirCheck {
  ok: boolean
  error?: string
}

/** Actions triggered by the native application menu / keyboard accelerators. */
export type MenuAction =
  | 'new-session'
  | 'stop-session'
  | 'restart-session'
  | 'close-session'
  | 'next-session'
  | 'prev-session'
  | 'rename-session'
  | 'duplicate-session'
  | 'clear-terminal'
  | 'copy-output'
  | 'open-cwd'
  | 'open-settings'
  | 'mode-grid'
  | 'mode-focus'
  | 'mode-split'
  | 'mode-overview'
  | 'mode-sphere'
  | 'toggle-sphere'

/**
 * The typed API surface available in the renderer as `window.agentAPI`.
 * Every method funnels through Electron IPC — the renderer never touches
 * node-pty, the filesystem, or the shell directly.
 */
export interface AgentAPI {
  listSessions(): Promise<SessionMeta[]>
  createSession(input: CreateSessionInput): Promise<SessionMeta>
  startSession(id: string): Promise<SessionMeta>
  stopSession(id: string): Promise<SessionMeta>
  restartSession(id: string): Promise<SessionMeta>
  removeSession(id: string): Promise<void>
  renameSession(id: string, name: string): Promise<SessionMeta>
  duplicateSession(id: string): Promise<SessionMeta>
  updateSession(id: string, patch: UpdateSessionPatch): Promise<SessionMeta>

  /** Send keystrokes/input to a running PTY. Fire-and-forget. */
  write(id: string, data: string): void
  /** Inform the PTY of a new terminal size. Fire-and-forget. */
  resize(id: string, cols: number, rows: number): void

  selectDirectory(defaultPath?: string): Promise<string | null>
  validateDir(path: string): Promise<DirCheck>
  openPath(path: string): Promise<void>

  getSettings(): Promise<Settings>
  setSettings(patch: Partial<Settings>): Promise<Settings>

  getLayout(): Promise<WorkspaceLayout>
  setLayout(patch: Partial<WorkspaceLayout>): Promise<WorkspaceLayout>

  /** Subscribe to PTY output. Returns an unsubscribe function. */
  onPtyData(cb: (e: PtyDataEvent) => void): () => void
  /** Subscribe to PTY exit events. Returns an unsubscribe function. */
  onPtyExit(cb: (e: PtyExitEvent) => void): () => void
  /** Subscribe to session status changes. Returns an unsubscribe function. */
  onSessionStatus(cb: (meta: SessionMeta) => void): () => void
  /** Subscribe to menu/accelerator actions. Returns an unsubscribe function. */
  onMenuAction(cb: (action: MenuAction) => void): () => void

  readonly platform: NodeJS.Platform
}
