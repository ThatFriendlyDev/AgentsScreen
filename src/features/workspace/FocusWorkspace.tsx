import { useState, useRef, useCallback } from 'react'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { StatusDot } from '../../components/StatusDot'
import { TerminalMount } from './TerminalMount'
import {
  PlayIcon,
  StopIcon,
  RestartIcon,
  FolderIcon,
  PlusIcon,
  CloseIcon
} from '../../components/Icons'

/** Git branch chip (shown in header when session has branch info — cwd used as hint). */
function BranchChip(): React.JSX.Element {
  return (
    <span className="ws-branch-chip">
      {/* git icon */}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="6" y1="3" x2="6" y2="15" />
        <circle cx="18" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M18 9a9 9 0 0 1-9 9" />
      </svg>
      main
    </span>
  )
}

/** Status badge pill. */
function StatusBadge({ status }: { status: SessionMeta['status'] }): React.JSX.Element {
  return (
    <span className={`ws-status-badge ws-status-badge-${status}`}>
      {status === 'running' ? 'Running'
        : status === 'stopped' ? 'Stopped'
        : status === 'error' ? 'Error'
        : status === 'exited' ? 'Exited'
        : status}
    </span>
  )
}

/** Amber spinner for "starting" state. */
function Spinner(): React.JSX.Element {
  return <span className="ws-spinner" aria-hidden="true" />
}

/** Body shown when session is starting. */
function StartingBody(): React.JSX.Element {
  return (
    <div className="ws-status-body ws-starting-body">
      <Spinner />
      <p className="ws-starting-label">Starting session…</p>
      <div className="ws-shimmer-bar" aria-hidden="true" />
    </div>
  )
}

/** Body shown when session is stopped or exited. */
function StoppedBody({
  session,
  onStart
}: {
  session: SessionMeta
  onStart: () => void
}): React.JSX.Element {
  const openCwd = useStore((s) => s.openCwd)
  const lastActive = session.lastActiveAt
    ? new Date(session.lastActiveAt).toLocaleString()
    : null
  return (
    <div className="ws-status-body ws-stopped-body">
      <div className="ws-stopped-icon" aria-hidden="true">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
        </svg>
      </div>
      <p className="ws-stopped-title">Session stopped</p>
      {lastActive && (
        <p className="ws-stopped-meta">
          Last active {lastActive}
          {session.command ? <> · <code className="ws-cmd-inline">{session.command}</code></> : null}
        </p>
      )}
      <div className="ws-stopped-actions">
        <button className="btn btn-primary" onClick={onStart}>
          <PlayIcon size={14} /> <span>Start session</span>
        </button>
        <button className="btn" onClick={() => openCwd(session.id)}>
          <FolderIcon size={14} /> <span>Open directory</span>
        </button>
      </div>
    </div>
  )
}

/** Red error strip + terminal log. */
function ErrorBody({
  session,
  onRestart,
  started
}: {
  session: SessionMeta
  onRestart: () => void
  started: boolean
}): React.JSX.Element {
  return (
    <div className="ws-error-body">
      <div className="ws-error-strip">
        <span className="ws-error-msg">{session.errorMessage ?? 'Session failed to start'}</span>
        <button className="btn btn-sm ws-error-restart" onClick={onRestart}>
          <RestartIcon size={13} /> <span>Restart</span>
        </button>
      </div>
      <div className="ws-error-term">
        {started ? (
          <TerminalMount sessionId={session.id} />
        ) : (
          <div className="ws-error-no-term" />
        )}
      </div>
    </div>
  )
}

/** Running body: live terminal + message input bar. */
function RunningBody({ session }: { session: SessionMeta }): React.JSX.Element {
  const [msg, setMsg] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const sendMsg = useCallback(() => {
    const text = msg.trim()
    if (!text) return
    window.agentAPI.write(session.id, text + '\r')
    setMsg('')
    inputRef.current?.focus()
  }, [msg, session.id])

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        sendMsg()
      }
    },
    [sendMsg]
  )

  return (
    <div className="ws-running-body">
      <div className="ws-terminal-area">
        <TerminalMount sessionId={session.id} />
      </div>
      <div className="ws-input-bar">
        <input
          ref={inputRef}
          className="ws-input-field"
          type="text"
          placeholder={`Send a message to ${session.name}…`}
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label={`Send message to ${session.name}`}
        />
        <button
          className="ws-send-btn"
          onClick={sendMsg}
          disabled={!msg.trim()}
          title="Send"
          aria-label="Send message"
        >
          {/* Send / arrow-up icon */}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}

/** The active-session card. */
function ActiveSessionPanel({ session }: { session: SessionMeta }): React.JSX.Element {
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)
  const openCwd = useStore((s) => s.openCwd)
  const started = useStore((s) => s.startedIds).has(session.id)

  const isRunning = session.status === 'running'
  const isStarting = session.status === 'stopped' && started // PTY active but status propagation in flight
  const isError = session.status === 'error'
  const isStopped = !isRunning && !isError && (session.status === 'stopped' || session.status === 'exited')

  return (
    <div className="panel ws-active-panel">
      {/* Header */}
      <div className="ws-panel-header">
        <StatusDot status={session.status} size={10} />
        <span className="ws-panel-name">{session.name}</span>
        <BranchChip />
        <StatusBadge status={session.status} />
        <div className="ws-header-spacer" />
        {/* Contextual primary action */}
        {isRunning ? (
          <button className="btn btn-sm ws-stop-btn" onClick={() => stop(session.id)} title="Stop session">
            <StopIcon size={13} /> <span>Stop</span>
          </button>
        ) : (
          <button className="btn btn-primary btn-sm" onClick={() => start(session.id)} title="Start session">
            <PlayIcon size={13} /> <span>Start</span>
          </button>
        )}
        <button className="icon-btn ws-hdr-icon-btn" title="Restart" onClick={() => restart(session.id)}>
          <RestartIcon size={15} />
        </button>
        <button className="icon-btn ws-hdr-icon-btn" title="Open directory" onClick={() => openCwd(session.id)}>
          <FolderIcon size={15} />
        </button>
      </div>

      {/* Body — status-dependent */}
      <div className="panel-body">
        {isRunning && started ? (
          // Wrap in focus-center so smoke still finds .focus-center .terminal-mount
          <div className="focus-center ws-focus-wrap">
            <RunningBody session={session} />
          </div>
        ) : isStarting ? (
          <StartingBody />
        ) : isError ? (
          <ErrorBody session={session} onRestart={() => restart(session.id)} started={started} />
        ) : isStopped ? (
          <StoppedBody session={session} onStart={() => start(session.id)} />
        ) : started ? (
          // Fallback: started but unknown state — show terminal
          <div className="focus-center ws-focus-wrap">
            <TerminalMount sessionId={session.id} />
          </div>
        ) : (
          <StoppedBody session={session} onStart={() => start(session.id)} />
        )}
      </div>
    </div>
  )
}

/** Empty state — no sessions at all or no panels open. */
function EmptyState(): React.JSX.Element {
  const hasSessions = useStore((s) => s.sessions.length > 0)
  const openNewSession = useStore((s) => s.openNewSession)
  const openPalette = useStore((s) => s.openPalette)
  return (
    <div className="empty-workspace ws-empty">
      <div className="ws-empty-icon" aria-hidden="true">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      </div>
      <h1>{hasSessions ? 'No session selected' : 'No sessions yet'}</h1>
      <p>
        {hasSessions
          ? 'Select a session from the sidebar or tab strip to view its terminal here.'
          : 'Create a Claude Code session to launch an interactive terminal.'}
      </p>
      <div className="empty-actions">
        <button className="btn btn-primary" onClick={openNewSession}>
          <PlusIcon size={14} /> <span>New session</span>
        </button>
        <button className="btn" onClick={openPalette}>
          <span>⌘K</span>
        </button>
      </div>
    </div>
  )
}

/** Tab strip: one tab per open panel session. */
function TabStrip(): React.JSX.Element {
  const panelIds = useStore((s) => s.panelIds)
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const selectSession = useStore((s) => s.selectSession)
  const closePanel = useStore((s) => s.closePanel)
  const openPalette = useStore((s) => s.openPalette)

  const sessionMap = new Map(sessions.map((s) => [s.id, s]))

  return (
    <div className="ws-tab-strip">
      {panelIds.map((id) => {
        const s = sessionMap.get(id)
        if (!s) return null
        const isActive = id === focusedId
        return (
          <button
            key={id}
            className={`ws-tab ${isActive ? 'ws-tab-active' : ''}`}
            onClick={() => selectSession(id)}
            title={s.name}
          >
            <span className={`ws-tab-dot status-dot status-${s.status}`} style={{ width: 7, height: 7 }} />
            <span className="ws-tab-name">{s.name}</span>
            <span
              className="ws-tab-close"
              role="button"
              tabIndex={0}
              title="Close tab"
              onClick={(e) => {
                e.stopPropagation()
                closePanel(id)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation()
                  closePanel(id)
                }
              }}
            >
              <CloseIcon size={11} />
            </span>
          </button>
        )
      })}
      <button className="ws-tab-add" title="Open session (⌘K)" onClick={openPalette} aria-label="Open session palette">
        <PlusIcon size={13} />
      </button>
    </div>
  )
}

/** One large interactive terminal in the center, with a tab strip above. */
export function FocusWorkspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const panelIds = useStore((s) => s.panelIds)
  const focusedId = useStore((s) => s.focusedId)

  // Resolve active session: focusedId first, then first panel, else null
  const activeId = focusedId && panelIds.includes(focusedId)
    ? focusedId
    : panelIds[0] ?? null
  const active = activeId ? sessions.find((s) => s.id === activeId) ?? null : null

  const hasPanels = panelIds.length > 0

  return (
    <main className="workspace focus-workspace">
      {/* Tab strip — only shown when there are open panels */}
      {hasPanels && <TabStrip />}

      {/* Main content */}
      {active ? (
        <div className="ws-panel-area">
          <ActiveSessionPanel session={active} />
        </div>
      ) : (
        <EmptyState />
      )}
    </main>
  )
}
