import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { IPC } from '../../src/types/ipc'
import { resolveCwd } from './spawn'
import type { SessionManager } from './session-manager'
import type { Store } from './store'

interface IpcContext {
  manager: SessionManager
  store: Store
  getWindow: () => BrowserWindow | null
}

/**
 * Register every IPC handler. Request/response calls use `ipcMain.handle`;
 * high-frequency PTY input/resize use `ipcMain.on` (fire-and-forget). All
 * inputs are coerced/validated before reaching the session manager.
 */
export function registerIpc({ manager, store, getWindow }: IpcContext): void {
  ipcMain.handle(IPC.SESSIONS_LIST, () => manager.list())
  ipcMain.handle(IPC.SESSIONS_CREATE, (_e, input) => manager.create(input ?? {}))
  ipcMain.handle(IPC.SESSIONS_START, (_e, id) => manager.start(String(id)))
  ipcMain.handle(IPC.SESSIONS_STOP, (_e, id) => manager.stop(String(id)))
  ipcMain.handle(IPC.SESSIONS_RESTART, (_e, id) => manager.restart(String(id)))
  ipcMain.handle(IPC.SESSIONS_REMOVE, (_e, id) => manager.remove(String(id)))
  ipcMain.handle(IPC.SESSIONS_RENAME, (_e, id, name) =>
    manager.rename(String(id), String(name ?? ''))
  )
  ipcMain.handle(IPC.SESSIONS_DUPLICATE, (_e, id) => manager.duplicate(String(id)))
  ipcMain.handle(IPC.SESSIONS_UPDATE, (_e, id, patch) =>
    manager.update(String(id), patch ?? {})
  )

  ipcMain.handle(IPC.SETTINGS_GET, () => store.getSettings())
  ipcMain.handle(IPC.SETTINGS_SET, (_e, patch) => store.setSettings(patch ?? {}))

  ipcMain.handle(IPC.VALIDATE_DIR, (_e, path) => {
    const check = resolveCwd(String(path ?? ''))
    return { ok: check.ok, error: check.error }
  })

  ipcMain.handle(IPC.DIALOG_SELECT_DIR, async (_e, defaultPath) => {
    const win = getWindow()
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: defaultPath ? String(defaultPath) : undefined
    })
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.SHELL_OPEN_PATH, async (_e, path) => {
    const check = resolveCwd(String(path ?? ''))
    if (!check.ok) throw new Error(check.error ?? 'Invalid path')
    const err = await shell.openPath(check.dir)
    if (err) throw new Error(err)
  })

  // Fire-and-forget input + resize.
  ipcMain.on(IPC.PTY_WRITE, (_e, id, data) => manager.write(String(id), String(data ?? '')))
  ipcMain.on(IPC.PTY_RESIZE, (_e, id, cols, rows) =>
    manager.resize(String(id), Number(cols), Number(rows))
  )
}
