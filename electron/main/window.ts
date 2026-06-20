import { BrowserWindow, shell } from 'electron'
import { join } from 'node:path'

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
