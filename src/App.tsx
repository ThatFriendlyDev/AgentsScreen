import { useEffect } from 'react'
import { useStore } from './state/store'
import { terminals } from './state/terminals'
import type { MenuAction } from './types/ipc'
import { Toolbar } from './components/Toolbar'
import { Sidebar } from './components/Sidebar'
import { TerminalArea } from './components/TerminalArea'
import { NewSessionModal } from './components/NewSessionModal'
import { SettingsModal } from './components/SettingsModal'

export function App(): React.JSX.Element {
  const ready = useStore((s) => s.ready)
  const newSessionOpen = useStore((s) => s.newSessionOpen)
  const settingsOpen = useStore((s) => s.settingsOpen)

  // Load persisted state once.
  useEffect(() => {
    useStore.getState().init()
  }, [])

  // Subscribe to push events from the main process. Each subscription returns
  // an unsubscribe function so listeners are cleaned up (no leaks).
  useEffect(() => {
    const api = window.agentAPI
    const offData = api.onPtyData(({ id, data }) => terminals.route(id, data))
    const offStatus = api.onSessionStatus((meta) => useStore.getState().applyStatus(meta))
    const offExit = api.onPtyExit(({ id, exitCode }) =>
      useStore.getState().handleExit(id, exitCode)
    )
    const offMenu = api.onMenuAction((action) => dispatchMenuAction(action))
    return () => {
      offData()
      offStatus()
      offExit()
      offMenu()
    }
  }, [])

  // Ctrl+Tab / Ctrl+Shift+Tab cycle sessions. Capture phase + stopPropagation
  // so the keystroke never reaches the focused terminal.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.key === 'Tab' || e.code === 'Tab')) {
        const st = useStore.getState()
        // Don't cycle sessions while a modal or inline rename is active — let
        // Tab behave normally for those surfaces.
        if (st.newSessionOpen || st.settingsOpen || st.renamingId) return
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) st.prev()
        else st.next()
      }
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [])

  if (!ready) {
    return <div className="loading">Loading…</div>
  }

  return (
    <div className="app">
      <Toolbar />
      <div className="app-body">
        <Sidebar />
        <TerminalArea />
      </div>
      {newSessionOpen && <NewSessionModal />}
      {settingsOpen && <SettingsModal />}
    </div>
  )
}

/** Map a native-menu/accelerator action to a store action. */
function dispatchMenuAction(action: MenuAction): void {
  const s = useStore.getState()
  const active = s.activeId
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
      if (active) s.requestRemove(active)
      break
    case 'stop-session':
      if (active) s.stop(active)
      break
    case 'restart-session':
      if (active) s.restart(active)
      break
    case 'rename-session':
      if (active) s.setRenaming(active)
      break
    case 'duplicate-session':
      if (active) s.duplicate(active)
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
  }
}
