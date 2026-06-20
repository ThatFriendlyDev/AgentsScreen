import { BrowserWindow, shell } from 'electron'
import { join } from 'node:path'

/**
 * True if a URL belongs to our own renderer: the Vite dev server in development,
 * or a `file://` URL (the built renderer) in production. Used to lock down
 * navigation and to validate the sender of privileged IPC messages.
 */
export function isAppUrl(url: string): boolean {
  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (devServerUrl) return url.startsWith(devServerUrl)
  return url.startsWith('file://')
}

/**
 * Create the main application window with a hardened renderer:
 * context isolation on, node integration off, sandboxed. The renderer can only
 * reach the main process through the typed preload bridge.
 */
export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 860,
    minHeight: 540,
    backgroundColor: '#1a1b26',
    show: false,
    title: 'AgentScreens',
    autoHideMenuBar: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })

  win.once('ready-to-show', () => win.show())

  // Open any external links (e.g. clicked URLs in the terminal) in the OS
  // browser rather than a new Electron window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  // Lock down navigation: the renderer must never leave its own origin (which
  // would let untrusted content inherit the privileged preload bridge).
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())

  // In dev, electron-vite serves the renderer over HTTP with HMR; in production
  // we load the built file.
  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (devServerUrl) {
    win.loadURL(devServerUrl)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}
