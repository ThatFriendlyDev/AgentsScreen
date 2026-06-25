import { useEffect } from 'react'
import { useStore } from './state/store'
import { terminals } from './state/terminals'
import { activity } from './state/sessionActivity'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import type { MenuAction } from './types/ipc'
import { Toolbar } from './components/Toolbar'
import { Sidebar } from './features/sessions/Sidebar'
import { Workspace } from './features/workspace/Workspace'
import { NewSessionModal } from './features/sessions/NewSessionModal'
import { EditSessionModal } from './features/sessions/EditSessionModal'
import { SettingsModal } from './features/sessions/SettingsModal'
import { CommandPalette } from './components/CommandPalette'
import { LogsDrawer } from './features/logs/LogsDrawer'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Toast } from './components/Toast'

export function App(): React.JSX.Element {
  const ready = useStore((s) => s.ready)
  const sidebarOpen = useStore((s) => s.sidebarOpen)
  const newSessionOpen = useStore((s) => s.newSessionOpen)
  const editSessionId = useStore((s) => s.editSessionId)
  const settingsOpen = useStore((s) => s.settingsOpen)
  const paletteOpen = useStore((s) => s.paletteOpen)
  const logsOpen = useStore((s) => s.logsOpen)

  // Load persisted state once.
  useEffect(() => {
    useStore.getState().init()
  }, [])

  // Subscribe to push events from the main process; clean up on unmount.
  useEffect(() => {
    const api = window.agentAPI
    const offData = api.onPtyData(({ id, data }) => {
      terminals.route(id, data)
      activity.ingest(id, data)
    })
    const offStatus = api.onSessionStatus((m) => useStore.getState().applyStatus(m))
    const offExit = api.onPtyExit(({ id, exitCode }) => useStore.getState().handleExit(id, exitCode))
    const offMenu = api.onMenuAction((a) => dispatchMenuAction(a))
    return () => {
      offData()
      offStatus()
      offExit()
      offMenu()
    }
  }, [])

  // One-second tick drives time-based activity states, "last active" labels,
  // and the per-session activity sparkline samples.
  useEffect(() => {
    const t = setInterval(() => {
      activity.sample()
      useStore.getState().tick()
    }, 1000)
    return () => clearInterval(t)
  }, [])

  useKeyboardShortcuts()

  if (!ready) return <div className="loading">Loading…</div>

  return (
    <div className="app">
      <Toolbar />
      <div className="app-body">
        {sidebarOpen && <Sidebar />}
        <div className="app-main">
          <Workspace />
          {logsOpen && <LogsDrawer />}
        </div>
      </div>
      {newSessionOpen && <NewSessionModal />}
      {editSessionId && <EditSessionModal key={editSessionId} />}
      {settingsOpen && <SettingsModal />}
      {paletteOpen && <CommandPalette />}
      <ConfirmDialog />
      <Toast />
    </div>
  )
}

/** Map native-menu/accelerator actions to store actions. */
const MODAL_GUARDED: ReadonlySet<MenuAction> = new Set([
  'stop-session',
  'restart-session',
  'rename-session',
  'duplicate-session',
  'close-session',
  'clear-terminal',
  'copy-output',
  'open-cwd',
  'next-session',
  'prev-session'
])

function dispatchMenuAction(action: MenuAction): void {
  const s = useStore.getState()
  const target = s.focusedId
  // Menu accelerators must honor the same modal/rename guard the renderer
  // keyboard shortcuts do, for session-mutating/navigation actions.
  if ((s.newSessionOpen || s.editSessionId || s.settingsOpen || s.renamingId) && MODAL_GUARDED.has(action)) return
  switch (action) {
    case 'new-session':
      s.openNewSession()
      break
    case 'open-settings':
      s.openSettings()
      break
    case 'next-session':
      s.next()
      break
    case 'prev-session':
      s.prev()
      break
    case 'close-session':
      // Close the focused panel (process keeps running); delete is explicit.
      if (target) s.closePanel(target)
      break
    case 'stop-session':
      if (target) s.stop(target)
      break
    case 'restart-session':
      if (target) s.restart(target)
      break
    case 'rename-session':
      if (target) s.setRenaming(target)
      break
    case 'duplicate-session':
      if (target) s.duplicate(target)
      break
    case 'clear-terminal':
      s.clearTerminal()
      break
    case 'copy-output':
      s.copyOutput()
      break
    case 'open-cwd':
      s.openCwd()
      break
    case 'mode-dashboard':
      s.setMode('dashboard')
      break
    case 'mode-grid':
      s.setMode('grid')
      break
    case 'mode-focus':
      s.setMode('focus')
      break
    case 'mode-split':
      s.setMode('split')
      break
    case 'mode-sphere':
      s.setMode('sphere')
      break
    case 'mode-logs':
      s.toggleLogs()
      break
  }
}
