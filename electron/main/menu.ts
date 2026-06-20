import { Menu, type MenuItemConstructorOptions } from 'electron'
import type { MenuAction } from '../../src/types/ipc'

/**
 * Build the native application menu. Custom items forward a {@link MenuAction}
 * to the renderer via `send`. Accelerators here are global to the focused
 * window, so they work even while a terminal has keyboard focus.
 *
 * Edit (copy/paste/etc.) accelerators use `registerAccelerator: false` so they
 * appear in the menu for discoverability but do NOT intercept the keys — that
 * lets Ctrl+C reach the terminal as SIGINT and Ctrl+V/Ctrl+A behave as the
 * shell's line-editing keys. Terminal copy/paste is handled in the renderer via
 * Ctrl+Shift+C / Ctrl+Shift+V.
 */
export function buildAppMenu(send: (action: MenuAction) => void): void {
  const isMac = process.platform === 'darwin'

  const action = (
    label: string,
    accelerator: string | undefined,
    name: MenuAction
  ): MenuItemConstructorOptions => ({ label, accelerator, click: () => send(name) })

  // Like `action`, but the accelerator is displayed only (the renderer owns the
  // actual key handling) so it never collides with terminal keys or double-fires.
  const modeItem = (
    label: string,
    accelerator: string | undefined,
    name: MenuAction
  ): MenuItemConstructorOptions => ({
    label,
    accelerator,
    registerAccelerator: false,
    click: () => send(name)
  })

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [{ role: 'appMenu' as const }]
      : []),
    {
      label: 'File',
      submenu: [
        action('New Session…', 'CmdOrCtrl+N', 'new-session'),
        action('Close Session', 'CmdOrCtrl+W', 'close-session'),
        { type: 'separator' },
        action('Settings…', 'CmdOrCtrl+,', 'open-settings'),
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut', registerAccelerator: false },
        { role: 'copy', registerAccelerator: false },
        { role: 'paste', registerAccelerator: false },
        { role: 'selectAll', registerAccelerator: false }
      ]
    },
    {
      label: 'Session',
      submenu: [
        action('Stop', 'CmdOrCtrl+Shift+X', 'stop-session'),
        action('Restart', 'CmdOrCtrl+Shift+R', 'restart-session'),
        action('Rename…', 'F2', 'rename-session'),
        action('Duplicate', 'CmdOrCtrl+Shift+D', 'duplicate-session'),
        { type: 'separator' },
        action('Clear Terminal', 'CmdOrCtrl+Shift+K', 'clear-terminal'),
        action('Copy Output', 'CmdOrCtrl+Shift+U', 'copy-output'),
        action('Open Working Directory', 'CmdOrCtrl+Shift+E', 'open-cwd'),
        { type: 'separator' },
        // Tab cycling is handled in the renderer (capture-phase keydown) because
        // Ctrl+Tab is not reliably deliverable as a menu accelerator. Shown here
        // without registration purely for discoverability.
        {
          label: 'Next Session',
          accelerator: 'Control+Tab',
          registerAccelerator: false,
          click: () => send('next-session')
        },
        {
          label: 'Previous Session',
          accelerator: 'Control+Shift+Tab',
          registerAccelerator: false,
          click: () => send('prev-session')
        }
      ]
    },
    {
      label: 'Layout',
      submenu: [
        // Mode / cycle / slot accelerators are owned by the renderer
        // (capture-phase keydown) so they work while a terminal is focused and
        // never double-fire. Shown here for discoverability only.
        modeItem('Grid', 'CmdOrCtrl+Shift+G', 'mode-grid'),
        modeItem('Focus', 'CmdOrCtrl+Shift+F', 'mode-focus'),
        modeItem('Split', undefined, 'mode-split'),
        modeItem('Overview', undefined, 'mode-overview'),
        modeItem('Sphere', 'CmdOrCtrl+Shift+O', 'mode-sphere'),
        { type: 'separator' },
        modeItem('Toggle Sphere Overlay', undefined, 'toggle-sphere')
      ]
    },
    {
      label: 'View',
      submenu: [
        // Keep reload available via the menu, but do NOT register its
        // accelerators: Ctrl+R is reverse-search inside the terminal, and
        // Ctrl+Shift+R (forceReload's default) collides with Session ▸ Restart.
        // A renderer reload would also dispose every xterm pane and its scrollback.
        { role: 'reload', registerAccelerator: false },
        { role: 'forceReload', registerAccelerator: false },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
