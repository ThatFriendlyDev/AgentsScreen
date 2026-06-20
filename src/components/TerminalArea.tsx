import { useStore } from '../state/store'
import type { SessionMeta } from '../types/session'
import { TerminalPane } from './TerminalPane'
import {
  PlusIcon,
  PlayIcon,
  RestartIcon,
  EraseIcon,
  CopyIcon,
  FolderIcon
} from './Icons'

/** Main area: the active session's terminal, its header actions, or a placeholder. */
export function TerminalArea(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const activeId = useStore((s) => s.activeId)
  const startedIds = useStore((s) => s.startedIds)
  const openNewSession = useStore((s) => s.openNewSession)

  const active = sessions.find((s) => s.id === activeId) ?? null

  if (sessions.length === 0) {
    return (
      <main className="terminal-area">
        <div className="empty-state">
          <h1>No agent sessions</h1>
          <p>Create a session to launch a Claude Code terminal inside the app.</p>
          <button className="btn btn-primary" onClick={openNewSession}>
            <PlusIcon /> <span>New session</span>
          </button>
          <p className="empty-hint">Tip: press Ctrl+N anytime to start a new session.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="terminal-area">
      {active && <TerminalHeader session={active} />}

      <div className="terminal-stack">
        {/* Every started session keeps a live, mounted terminal so background
            sessions keep running and their scrollback is preserved. */}
        {sessions
          .filter((s) => startedIds.has(s.id))
          .map((s) => (
            <TerminalPane key={s.id} sessionId={s.id} active={s.id === activeId} />
          ))}

        {/* Placeholder shown when the active session has no live terminal yet. */}
        {active && !startedIds.has(active.id) && <Placeholder session={active} />}
      </div>
    </main>
  )
}

function TerminalHeader({ session }: { session: SessionMeta }): React.JSX.Element {
  const clearTerminal = useStore((s) => s.clearTerminal)
  const copyOutput = useStore((s) => s.copyOutput)
  const openCwd = useStore((s) => s.openCwd)
  const started = useStore((s) => s.startedIds).has(session.id)

  return (
    <div className="terminal-header">
      <div className="terminal-header-info">
        <span className={`status-dot status-${session.status}`} />
        <span className="terminal-header-name">{session.name}</span>
        <span className="terminal-header-cwd" title={session.cwd}>
          {session.cwd}
        </span>
      </div>
      <div className="terminal-header-actions">
        <button
          className="icon-btn"
          title="Clear terminal (Ctrl+Shift+K)"
          disabled={!started}
          onClick={() => clearTerminal(session.id)}
        >
          <EraseIcon size={15} />
        </button>
        <button
          className="icon-btn"
          title="Copy output (Ctrl+Shift+U)"
          disabled={!started}
          onClick={() => copyOutput(session.id)}
        >
          <CopyIcon size={15} />
        </button>
        <button
          className="icon-btn"
          title="Open working directory (Ctrl+Shift+O)"
          onClick={() => openCwd(session.id)}
        >
          <FolderIcon size={15} />
        </button>
      </div>
    </div>
  )
}

/** Shown for a session that is stopped/exited/errored and has no live terminal. */
function Placeholder({ session }: { session: SessionMeta }): React.JSX.Element {
  const start = useStore((s) => s.start)
  const isError = session.status === 'error'

  return (
    <div className="placeholder">
      <div className={`placeholder-card ${isError ? 'placeholder-error' : ''}`}>
        <h2>
          {isError
            ? 'Could not start session'
            : session.status === 'exited'
              ? 'Session exited'
              : 'Session stopped'}
        </h2>
        {isError && session.errorMessage && (
          <p className="placeholder-message">{session.errorMessage}</p>
        )}
        {!isError && (
          <p className="placeholder-message">
            <code>{session.command}</code> in <code>{session.cwd}</code>
          </p>
        )}
        <button className="btn btn-primary" onClick={() => start(session.id)}>
          {isError ? <RestartIcon /> : <PlayIcon />}
          <span>{isError ? 'Retry' : 'Start session'}</span>
        </button>
      </div>
    </div>
  )
}
