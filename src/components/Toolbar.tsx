import { useStore } from '../state/store'
import { PlusIcon, StopIcon, RestartIcon, SettingsIcon, PlayIcon } from './Icons'

/** Top toolbar: new session, run/stop/restart the active session, settings. */
export function Toolbar(): React.JSX.Element {
  const activeId = useStore((s) => s.activeId)
  const sessions = useStore((s) => s.sessions)
  const active = sessions.find((s) => s.id === activeId) ?? null
  const isRunning = active?.status === 'running'

  const openNewSession = useStore((s) => s.openNewSession)
  const openSettings = useStore((s) => s.openSettings)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="brand-dot" />
        <span className="brand-name">AgentScreens</span>
      </div>

      <div className="toolbar-actions">
        <button className="btn btn-primary" onClick={openNewSession} title="New session (Ctrl+N)">
          <PlusIcon /> <span>New</span>
        </button>

        {isRunning ? (
          <button
            className="btn"
            onClick={() => active && stop(active.id)}
            disabled={!active}
            title="Stop session (Ctrl+Shift+X)"
          >
            <StopIcon /> <span>Stop</span>
          </button>
        ) : (
          <button
            className="btn"
            onClick={() => active && start(active.id)}
            disabled={!active}
            title="Start session"
          >
            <PlayIcon /> <span>Start</span>
          </button>
        )}

        <button
          className="btn"
          onClick={() => active && restart(active.id)}
          disabled={!active}
          title="Restart session (Ctrl+Shift+R)"
        >
          <RestartIcon /> <span>Restart</span>
        </button>
      </div>

      <div className="toolbar-spacer" />

      <button className="btn btn-icon" onClick={openSettings} title="Settings (Ctrl+,)">
        <SettingsIcon />
      </button>
    </header>
  )
}
