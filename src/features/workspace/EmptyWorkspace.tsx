import { useStore } from '../../state/store'
import { PlusIcon, DashboardIcon } from '../../components/Icons'

/** Shown in terminal modes when no panels are open. */
export function EmptyWorkspace(): React.JSX.Element {
  const hasSessions = useStore((s) => s.sessions.length > 0)
  const openNewSession = useStore((s) => s.openNewSession)
  const setMode = useStore((s) => s.setMode)
  return (
    <div className="empty-workspace">
      <h1>{hasSessions ? 'No panels open' : 'No agent sessions yet'}</h1>
      <p>
        {hasSessions
          ? 'Open a session from the Dashboard or the sidebar to see its terminal here.'
          : 'Create a Claude Code session to launch an interactive terminal.'}
      </p>
      <div className="empty-actions">
        <button className="btn btn-primary" onClick={openNewSession}>
          <PlusIcon /> <span>New session</span>
        </button>
        {hasSessions && (
          <button className="btn" onClick={() => setMode('dashboard')}>
            <DashboardIcon /> <span>Open Dashboard</span>
          </button>
        )}
      </div>
    </div>
  )
}
