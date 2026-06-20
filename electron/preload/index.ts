import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '../../src/types/ipc'
import type {
  AgentAPI,
  MenuAction,
  PtyDataEvent,
  PtyExitEvent
} from '../../src/types/ipc'
import type {
  CreateSessionInput,
  SessionMeta,
  Settings,
  UpdateSessionPatch
} from '../../src/types/session'
import type { WorkspaceLayout } from '../../src/types/workspace'

/**
 * Helper to subscribe to a push channel and return an unsubscribe function,
 * so React effects can clean up listeners and avoid leaks.
 */
function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: AgentAPI = {
  listSessions: () => ipcRenderer.invoke(IPC.SESSIONS_LIST),
  createSession: (input: CreateSessionInput) =>
    ipcRenderer.invoke(IPC.SESSIONS_CREATE, input),
  startSession: (id: string) => ipcRenderer.invoke(IPC.SESSIONS_START, id),
  stopSession: (id: string) => ipcRenderer.invoke(IPC.SESSIONS_STOP, id),
  restartSession: (id: string) => ipcRenderer.invoke(IPC.SESSIONS_RESTART, id),
  removeSession: (id: string) => ipcRenderer.invoke(IPC.SESSIONS_REMOVE, id),
  renameSession: (id: string, name: string) =>
    ipcRenderer.invoke(IPC.SESSIONS_RENAME, id, name),
  duplicateSession: (id: string) => ipcRenderer.invoke(IPC.SESSIONS_DUPLICATE, id),
  updateSession: (id: string, patch: UpdateSessionPatch) =>
    ipcRenderer.invoke(IPC.SESSIONS_UPDATE, id, patch),

  write: (id: string, data: string) => ipcRenderer.send(IPC.PTY_WRITE, id, data),
  resize: (id: string, cols: number, rows: number) =>
    ipcRenderer.send(IPC.PTY_RESIZE, id, cols, rows),

  selectDirectory: (defaultPath?: string) =>
    ipcRenderer.invoke(IPC.DIALOG_SELECT_DIR, defaultPath),
  validateDir: (path: string) => ipcRenderer.invoke(IPC.VALIDATE_DIR, path),
  openPath: (path: string) => ipcRenderer.invoke(IPC.SHELL_OPEN_PATH, path),

  getSettings: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
  setSettings: (patch: Partial<Settings>) => ipcRenderer.invoke(IPC.SETTINGS_SET, patch),

  getLayout: () => ipcRenderer.invoke(IPC.LAYOUT_GET),
  setLayout: (patch: Partial<WorkspaceLayout>) => ipcRenderer.invoke(IPC.LAYOUT_SET, patch),

  onPtyData: (cb: (e: PtyDataEvent) => void) => subscribe(IPC.PTY_DATA, cb),
  onPtyExit: (cb: (e: PtyExitEvent) => void) => subscribe(IPC.PTY_EXIT, cb),
  onSessionStatus: (cb: (meta: SessionMeta) => void) => subscribe(IPC.SESSION_STATUS, cb),
  onMenuAction: (cb: (action: MenuAction) => void) => subscribe(IPC.MENU_ACTION, cb),

  platform: process.platform
}

// Expose the API on `window.agentAPI` behind the context bridge.
contextBridge.exposeInMainWorld('agentAPI', api)
