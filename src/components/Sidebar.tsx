import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import type { SessionMeta, SessionStatus } from '../types/session'
import {
  PlusIcon,
  StopIcon,
  PlayIcon,
  RestartIcon,
  DuplicateIcon,
  FolderIcon,
  CloseIcon
} from './Icons'

const STATUS_LABEL: Record<SessionStatus, string> = {
  running: 'Running',
  stopped: 'Stopped',
  exited: 'Exited',
  error: 'Error'
}

function StatusDot({ status }: { status: SessionStatus }): React.JSX.Element {
  return (
    <span
      className={`status-dot status-${status}`}
      title={STATUS_LABEL[status]}
      aria-label={STATUS_LABEL[status]}
    />
  )
}

/** Left sidebar: the list of agent sessions plus per-session controls. */
export function Sidebar(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const openNewSession = useStore((s) => s.openNewSession)

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">Sessions</span>
        <span className="sidebar-count">{sessions.length}</span>
      </div>

      <div className="session-list" role="listbox" aria-label="Agent sessions">
        {sessions.length === 0 ? (
          <div className="session-list-empty">
            <p>No sessions yet.</p>
            <button className="btn btn-primary btn-sm" onClick={openNewSession}>
              <PlusIcon /> <span>New session</span>
            </button>
          </div>
        ) : (
          sessions.map((session) => <SessionItem key={session.id} session={session} />)
        )}
      </div>

      <div className="sidebar-footer">
        <button className="btn btn-block" onClick={openNewSession} title="New session (Ctrl+N)">
          <PlusIcon /> <span>New session</span>
        </button>
      </div>
    </aside>
  )
}

function SessionItem({ session }: { session: SessionMeta }): React.JSX.Element {
  const activeId = useStore((s) => s.activeId)
  const renamingId = useStore((s) => s.renamingId)
  const setActive = useStore((s) => s.setActive)
  const setRenaming = useStore((s) => s.setRenaming)
  const rename = useStore((s) => s.rename)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)
  const duplicate = useStore((s) => s.duplicate)
  const requestRemove = useStore((s) => s.requestRemove)
  const openCwd = useStore((s) => s.openCwd)

  const isActive = session.id === activeId
  const isRenaming = session.id === renamingId
  const isRunning = session.status === 'running'

  return (
    <div
      className={`session-item ${isActive ? 'active' : ''}`}
      role="option"
      aria-selected={isActive}
      tabIndex={0}
      onClick={() => setActive(session.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setActive(session.id)
        }
      }}
    >
      <StatusDot status={session.status} />

      <div className="session-item-body">
        {isRenaming ? (
          <RenameInput
            initial={session.name}
            onCommit={(name) => rename(session.id, name)}
            onCancel={() => setRenaming(null)}
          />
        ) : (
          <div
            className="session-name"
            onDoubleClick={(e) => {
              e.stopPropagation()
              setRenaming(session.id)
            }}
            title={session.name}
          >
            {session.name}
          </div>
        )}
        <div className="session-meta" title={session.command}>
          {session.status === 'error' && session.errorMessage
            ? session.errorMessage
            : session.command}
        </div>
      </div>

      <div className="session-actions" onClick={(e) => e.stopPropagation()}>
        {isRunning ? (
          <button className="icon-btn" title="Stop" onClick={() => stop(session.id)}>
            <StopIcon size={14} />
          </button>
        ) : (
          <button className="icon-btn" title="Start" onClick={() => start(session.id)}>
            <PlayIcon size={14} />
          </button>
        )}
        <button className="icon-btn" title="Restart" onClick={() => restart(session.id)}>
          <RestartIcon size={14} />
        </button>
        <button className="icon-btn" title="Duplicate" onClick={() => duplicate(session.id)}>
          <DuplicateIcon size={14} />
        </button>
        <button
          className="icon-btn"
          title="Open working directory"
          onClick={() => openCwd(session.id)}
        >
          <FolderIcon size={14} />
        </button>
        <button
          className="icon-btn icon-btn-danger"
          title="Close session"
          onClick={() => requestRemove(session.id)}
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </div>
  )
}

function RenameInput({
  initial,
  onCommit,
  onCancel
}: {
  initial: string
  onCommit: (name: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const [value, setValue] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])

  return (
    <input
      ref={ref}
      className="rename-input"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') {
          const trimmed = value.trim()
          if (trimmed) onCommit(trimmed)
          else onCancel()
        } else if (e.key === 'Escape') {
          onCancel()
        }
      }}
      onBlur={() => {
        const trimmed = value.trim()
        if (trimmed && trimmed !== initial) onCommit(trimmed)
        else onCancel()
      }}
    />
  )
}
