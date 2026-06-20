import {
  BrowserWindow,
  dialog,
  ipcMain,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent
} from 'electron'
import { IPC } from '../../src/types/ipc'
import { resolveCwd } from './spawn'
import { isAppUrl } from './window'
import type { SessionManager } from './session-manager'
import type { Store } from './store'
import type {
  CreateSessionInput,
  Settings,
  UpdateSessionPatch
} from '../../src/types/session'
import type { WorkspaceLayout } from '../../src/types/workspace'

interface IpcContext {
  manager: SessionManager
  store: Store
  getWindow: () => BrowserWindow | null
}

/** Reject IPC from any frame that is not our own renderer (defense-in-depth). */
function isTrustedSender(e: IpcMainInvokeEvent | IpcMainEvent): boolean {
  return isAppUrl(e.senderFrame?.url ?? '')
}

/**
 * Register every IPC handler. Request/response calls use `ipcMain.handle`;
 * high-frequency PTY input/resize use `ipcMain.on` (fire-and-forget). All
 * inputs are coerced/validated and every sender is verified before reaching
 * the session manager.
 */
export function registerIpc({ manager, store, getWindow }: IpcContext): void {
  // Wrap an invoke handler so untrusted senders are rejected uniformly.
  const handle = (
    channel: string,
    fn: (e: IpcMainInvokeEvent, ...args: unknown[]) => unknown
  ): void => {
    ipcMain.handle(channel, (e, ...args) => {
      if (!isTrustedSender(e)) throw new Error('Untrusted IPC sender')
      return fn(e, ...args)
    })
  }

  handle(IPC.SESSIONS_LIST, () => manager.list())
  handle(IPC.SESSIONS_CREATE, (_e, input) =>
    manager.create((input ?? {}) as CreateSessionInput)
  )
  handle(IPC.SESSIONS_START, (_e, id) => manager.start(String(id)))
  handle(IPC.SESSIONS_STOP, (_e, id) => manager.stop(String(id)))
  handle(IPC.SESSIONS_RESTART, (_e, id) => manager.restart(String(id)))
  handle(IPC.SESSIONS_REMOVE, (_e, id) => manager.remove(String(id)))
  handle(IPC.SESSIONS_RENAME, (_e, id, name) => manager.rename(String(id), String(name ?? '')))
  handle(IPC.SESSIONS_DUPLICATE, (_e, id) => manager.duplicate(String(id)))
  handle(IPC.SESSIONS_UPDATE, (_e, id, patch) =>
    manager.update(String(id), (patch ?? {}) as UpdateSessionPatch)
  )

  handle(IPC.SETTINGS_GET, () => store.getSettings())
  handle(IPC.SETTINGS_SET, (_e, patch) => store.setSettings((patch ?? {}) as Partial<Settings>))

  handle(IPC.LAYOUT_GET, () => store.getLayout())
  handle(IPC.LAYOUT_SET, (_e, patch) => store.setLayout((patch ?? {}) as Partial<WorkspaceLayout>))

  handle(IPC.VALIDATE_DIR, (_e, path) => {
    const check = resolveCwd(String(path ?? ''))
    return { ok: check.ok, error: check.error }
  })

  handle(IPC.DIALOG_SELECT_DIR, async (_e, defaultPath) => {
    const win = getWindow()
    const options: Electron.OpenDialogOptions = {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: defaultPath ? String(defaultPath) : undefined
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0]
  })

  handle(IPC.SHELL_OPEN_PATH, async (_e, path) => {
    const check = resolveCwd(String(path ?? ''))
    if (!check.ok) throw new Error(check.error ?? 'Invalid path')
    const err = await shell.openPath(check.dir)
    if (err) throw new Error(err)
  })

  // Fire-and-forget input + resize (drop silently if the sender is untrusted).
  ipcMain.on(IPC.PTY_WRITE, (e, id, data) => {
    if (!isTrustedSender(e)) return
    manager.write(String(id), String(data ?? ''))
  })
  ipcMain.on(IPC.PTY_RESIZE, (e, id, cols, rows) => {
    if (!isTrustedSender(e)) return
    manager.resize(String(id), Number(cols), Number(rows))
  })
}
