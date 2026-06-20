import { useStore, type SortKey } from '../../state/store'
import type { SessionMeta, SessionStatus } from '../../types/session'
import { StatusDot } from '../../components/StatusDot'
import { RenameInput } from '../../components/RenameInput'
import { PlusIcon, PlayIcon, StopIcon, PinIcon, CloseIcon } from '../../components/Icons'

const STATUS_ORDER: Record<SessionStatus, number> = {
  running: 0,
  error: 1,
  exited: 2,
  stopped: 3
}

/** Pinned sessions always float to the top; then sort by the chosen key. */
function compareSessions(a: SessionMeta, b: SessionMeta, key: SortKey): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  switch (key) {
    case 'name':
      return a.name.localeCompare(b.name)
    case 'status':
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.lastActiveAt - a.lastActiveAt
    case 'recent':
    case 'pinned':
    default:
      return b.lastActiveAt - a.lastActiveAt
  }
}

/** Left sidebar: searchable, sortable session list with quick controls. */
export function Sidebar(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const search = useStore((s) => s.search)
  const sortKey = useStore((s) => s.sortKey)
  const setSortKey = useStore((s) => s.setSortKey)
  const openNewSession = useStore((s) => s.openNewSession)

  const q = search.trim().toLowerCase()
  const visible = sessions
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.command.toLowerCase().includes(q) ||
        s.cwd.toLowerCase().includes(q)
    )
    .slice()
    .sort((a, b) => compareSessions(a, b, sortKey))

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">Sessions</span>
        <span className="sidebar-count">{sessions.length}</span>
        <select
          className="sort-select"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          title="Sort sessions"
        >
          <option value="pinned">Smart</option>
          <option value="recent">Last active</option>
          <option value="name">Name</option>
          <option value="status">Status</option>
        </select>
      </div>

      <div className="session-list" role="listbox" aria-label="Agent sessions">
        {visible.length === 0 ? (
          <div className="session-list-empty">
            <p>{q ? 'No matching sessions.' : 'No sessions yet.'}</p>
            {!q && (
              <button className="btn btn-primary btn-sm" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            )}
          </div>
        ) : (
          visible.map((s) => <SessionItem key={s.id} session={s} />)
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
  const focusedId = useStore((s) => s.focusedId)
  const renamingId = useStore((s) => s.renamingId)
  const panelIds = useStore((s) => s.panelIds)
  const selectedIds = useStore((s) => s.selectedIds)
  const selectSession = useStore((s) => s.selectSession)
  const toggleSelected = useStore((s) => s.toggleSelected)
  const clearSelection = useStore((s) => s.clearSelection)
  const setRenaming = useStore((s) => s.setRenaming)
  const rename = useStore((s) => s.rename)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const togglePin = useStore((s) => s.togglePin)
  const requestRemove = useStore((s) => s.requestRemove)

  const isFocused = session.id === focusedId
  const isRenaming = session.id === renamingId
  const inWorkspace = panelIds.includes(session.id)
  const isSelected = selectedIds.has(session.id)
  const isRunning = session.status === 'running'

  return (
    <div
      className={`session-item ${isFocused ? 'active' : ''} ${isSelected ? 'selected' : ''}`}
      style={{ ['--accent' as string]: session.color }}
      role="option"
      aria-selected={isFocused}
      tabIndex={0}
      onClick={(e) => {
        if (e.detail > 1) return // part of a double-click (rename) — ignore
        if (e.ctrlKey || e.metaKey) {
          toggleSelected(session.id, true)
        } else {
          clearSelection()
          selectSession(session.id)
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          selectSession(session.id)
        }
      }}
    >
      <span className="item-accent" />
      <StatusDot status={session.status} />
      <div className="item-body">
        {isRenaming ? (
          <RenameInput
            initial={session.name}
            onCommit={(n) => rename(session.id, n)}
            onCancel={() => setRenaming(null)}
          />
        ) : (
          <div
            className="item-name"
            title={session.name}
            onDoubleClick={(e) => {
              e.stopPropagation()
              setRenaming(session.id)
            }}
          >
            {session.pinned && <PinIcon size={10} className="pin-mark" />}
            {session.name}
            {inWorkspace && <span className="in-ws-dot" title="Open in workspace" />}
          </div>
        )}
        <div className="item-meta" title={session.cwd}>
          {session.command}
        </div>
      </div>
      <div className="item-actions" onClick={(e) => e.stopPropagation()}>
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={13} />
        </button>
        {isRunning ? (
          <button className="icon-btn" title="Stop" onClick={() => stop(session.id)}>
            <StopIcon size={13} />
          </button>
        ) : (
          <button className="icon-btn" title="Start" onClick={() => start(session.id)}>
            <PlayIcon size={13} />
          </button>
        )}
        <button
          className="icon-btn icon-btn-danger"
          title="Delete session"
          onClick={() => requestRemove(session.id)}
        >
          <CloseIcon size={13} />
        </button>
      </div>
    </div>
  )
}
