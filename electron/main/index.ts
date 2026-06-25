import { app, BrowserWindow, session } from 'electron'
import { createMainWindow } from './window'
import { SessionManager } from './session-manager'
import { Store } from './store'
import { registerIpc } from './ipc'
import { buildAppMenu } from './menu'
import { IPC, type MenuAction } from '../../src/types/ipc'

// Module-scoped so the quit handler can reach them.
let mainWindow: BrowserWindow | null = null
let manager: SessionManager | null = null
let store: Store | null = null

// Ensure a single instance — a second launch focuses the existing window.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  // node-pty reports some spawn failures (e.g. an un-launchable executable)
  // asynchronously from a worker thread, bypassing the try/catch around
  // spawn(). A single bad session must never crash the whole app — and every
  // other running agent with it — so log uncaught main-process errors instead
  // of letting Electron show a fatal dialog and exit.
  process.on('uncaughtException', (err) => {
    console.error('[main] uncaught exception:', err)
  })

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    store = new Store()
    manager = new SessionManager(store.getSettings().defaultCommand)
    manager.loadFromStore(store.getSessions())

    // Persist whenever state changes; forward live events to the renderer.
    manager.on('persist', () => store?.setSessions(manager!.list()))
    manager.on('data', (id, data) =>
      mainWindow?.webContents.send(IPC.PTY_DATA, { id, data })
    )
    manager.on('status', (meta) => mainWindow?.webContents.send(IPC.SESSION_STATUS, meta))
    manager.on('exit', (id, exitCode, signal) =>
      mainWindow?.webContents.send(IPC.PTY_EXIT, { id, exitCode, signal })
    )

    registerIpc({ manager, store, getWindow: () => mainWindow })

    const sendMenu = (a: MenuAction) => mainWindow?.webContents.send(IPC.MENU_ACTION, a)
    buildAppMenu(sendMenu)

    // Apply a strict Content-Security-Policy in production. (Skipped in dev so
    // Vite's HMR / React refresh keep working.)
    if (app.isPackaged) {
      session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
        cb({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:"
            ]
          }
        })
      })
    }

    mainWindow = createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  let quitting = false
  app.on('before-quit', () => {
    if (quitting) return
    quitting = true
    try {
      manager?.killAll()
    } catch (err) {
      console.error('[main] killAll failed:', err)
    }
    try {
      store?.flush()
    } catch (err) {
      console.error('[main] store flush failed:', err)
    }
  })
}
