import { useCallback, useState } from 'react'
import { useStore, type SortKey } from '../../state/store'
import type { FilterKey } from '../../types/workspace'
import type { SessionMeta, SessionStatus } from '../../types/session'
import { activity, deriveActivity } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { shortCwd, relativeTime } from '../dashboard/format'
import { RenameInput } from '../../components/RenameInput'
import { ContextMenu } from '../../components/ContextMenu'
import { ResizeHandle } from '../../components/ResizeHandle'
import {
  PlusIcon,
  PlayIcon,
  StopIcon,
  RestartIcon,
  PinIcon,
  DuplicateIcon,
  FolderIcon,
  PencilIcon,
  TrashIcon,
  MaximizeIcon,
  SettingsIcon
} from '../../components/Icons'

const STATUS_ORDER: Record<SessionStatus, number> = { running: 0, error: 1, exited: 2, stopped: 3 }

function compareSessions(a: SessionMeta, b: SessionMeta, key: SortKey): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  switch (key) {
    case 'name':
      return a.name.localeCompare(b.name)
    case 'status':
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.lastActiveAt - a.lastActiveAt
    default:
      return (
        Math.max(b.lastActiveAt, activity.lastOutputAt(b.id)) -
        Math.max(a.lastActiveAt, activity.lastOutputAt(a.id))
      )
  }
}

interface MenuPos {
  x: number
  y: number
  id: string
}

/** Left sidebar: searchable, sortable, filterable session list with activity. */
export function Sidebar(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const search = useStore((s) => s.search)
  const filter = useStore((s) => s.filter)
  const sortKey = useStore((s) => s.sortKey)
  const setSortKey = useStore((s) => s.setSortKey)
  const setFilter = useStore((s) => s.setFilter)
  const openNewSession = useStore((s) => s.openNewSession)
  const sidebarWidth = useStore((s) => s.sidebarWidth)
  const setSidebarWidth = useStore((s) => s.setSidebarWidth)
  useStore((s) => s.nowTick) // re-evaluate waiting filter each second

  const [menu, setMenu] = useState<MenuPos | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const now = Date.now()
  const q = search.trim().toLowerCase()

  const visible = sessions
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.command.toLowerCase().includes(q) ||
        s.cwd.toLowerCase().includes(q)
    )
    .filter((s) => {
      switch (filter) {
        case 'running':
          return s.status === 'running'
        case 'errored':
          return s.status === 'error'
        case 'pinned':
          return s.pinned
        case 'waiting':
          return deriveActivity(s, activity.lastOutputAt(s.id), now) === 'waiting'
        default:
          return true
      }
    })
    .slice()
    .sort((a, b) => compareSessions(a, b, sortKey))

  const runningCount = sessions.filter((s) => s.status === 'running').length
  const stoppedCount = sessions.filter((s) => s.status === 'stopped' || s.status === 'exited').length
  const errorCount = sessions.filter((s) => s.status === 'error').length
  const idleCount = sessions.filter(
    (s) => s.status === 'running' && deriveActivity(s, activity.lastOutputAt(s.id), now) === 'idle'
  ).length

  const menuSession = menu ? sessions.find((s) => s.id === menu.id) : null

  return (
    <aside className="sidebar" style={{ width: sidebarWidth }}>
      {/* Header */}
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
          <option value="recent">Recent</option>
          <option value="name">Name</option>
          <option value="status">Status</option>
        </select>
      </div>

      {/* Filter chips: All / running / stopped / error */}
      <div className="sb-filter-chips">
        <button
          className={`sb-chip ${filter === 'all' ? 'sb-chip-active' : ''}`}
          onClick={() => setFilter('all' as FilterKey)}
        >
          All
        </button>
        <button
          className={`sb-chip ${filter === 'running' ? 'sb-chip-active sb-chip-active-running' : ''}`}
          onClick={() => setFilter('running' as FilterKey)}
        >
          <span className="sb-dot sb-dot-running" />
          {runningCount}
        </button>
        <button
          className="sb-chip"
          onClick={() => setFilter('all' as FilterKey)}
          title="Stopped sessions (click for all)"
        >
          <span className="sb-dot sb-dot-stopped" />
          {stoppedCount}
        </button>
        <button
          className={`sb-chip ${filter === 'errored' ? 'sb-chip-active sb-chip-active-error' : ''}`}
          onClick={() => setFilter('errored' as FilterKey)}
        >
          <span className="sb-dot sb-dot-error" />
          {errorCount}
        </button>
      </div>

      {/* Session list */}
      <div className="session-list" role="listbox" aria-label="Agent sessions">
        {visible.length === 0 ? (
          <div className="session-list-empty">
            <p>{q || filter !== 'all' ? 'No matching sessions.' : 'No sessions yet.'}</p>
            {!q && filter === 'all' && (
              <button className="btn btn-primary btn-sm" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            )}
          </div>
        ) : (
          visible.map((s) => (
            <SessionItem
              key={s.id}
              session={s}
              onContextMenu={(x, y) => setMenu({ x, y, id: s.id })}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="sb-footer-stats">
          <span className="sb-dot sb-dot-running" />
          <span className="sb-footer-text">{runningCount} running</span>
          <span className="sb-footer-sep">·</span>
          <span className="sb-footer-text">{idleCount} idle</span>
        </div>
        <button className="btn btn-block" onClick={openNewSession} title="New session (Ctrl+N)">
          <PlusIcon /> <span>New session</span>
        </button>
      </div>

      {menu && menuSession && (
        <SessionContextMenu pos={menu} session={menuSession} onClose={closeMenu} />
      )}

      <ResizeHandle side="right" onResize={(x) => setSidebarWidth(x)} />
    </aside>
  )
}

function SessionItem({
  session,
  onContextMenu
}: {
  session: SessionMeta
  onContextMenu: (x: number, y: number) => void
}): React.JSX.Element {
  const focusedId = useStore((s) => s.focusedId)
  const renamingId = useStore((s) => s.renamingId)
  const selectedIds = useStore((s) => s.selectedIds)
  const selectSession = useStore((s) => s.selectSession)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const toggleSelected = useStore((s) => s.toggleSelected)
  const clearSelection = useStore((s) => s.clearSelection)
  const setRenaming = useStore((s) => s.setRenaming)
  const rename = useStore((s) => s.rename)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const togglePin = useStore((s) => s.togglePin)
  const nowTick = useStore((s) => s.nowTick)
  const { unread, lastOutputAt } = useSessionActivity(session)

  const isFocused = session.id === focusedId
  const isRenaming = session.id === renamingId
  const isSelected = selectedIds.has(session.id)
  const isRunning = session.status === 'running'

  const dotClass =
    session.status === 'running'
      ? 'sb-dot-running'
      : session.status === 'error'
        ? 'sb-dot-error'
        : 'sb-dot-stopped'

  const now = nowTick > 0 ? Date.now() : Date.now()
  const lastAt = Math.max(session.lastActiveAt, lastOutputAt)
  const relTime = lastAt ? relativeTime(lastAt, now) : '—'

  // Compact command display (just the binary name)
  const cmdDisplay = session.command.split(/\s+/)[0].split(/[\\/]/).pop() ?? session.command

  return (
    <div
      className={`session-item ${isFocused ? 'active' : ''} ${isSelected ? 'selected' : ''}`}
      style={{ ['--accent' as string]: session.color }}
      role="option"
      aria-selected={isFocused}
      tabIndex={0}
      onClick={(e) => {
        if (e.detail > 1) return
        if (e.ctrlKey || e.metaKey) toggleSelected(session.id, true)
        else {
          clearSelection()
          selectSession(session.id)
        }
      }}
      onDoubleClick={() => focusSessionLarge(session.id)}
      onContextMenu={(e) => {
        e.preventDefault()
        onContextMenu(e.clientX, e.clientY)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          selectSession(session.id)
        }
      }}
    >
      {/* 3px left accent bar */}
      <span className="item-accent" />

      <div className="item-body">
        {isRenaming ? (
          <RenameInput
            initial={session.name}
            onCommit={(n) => rename(session.id, n)}
            onCancel={() => setRenaming(null)}
          />
        ) : (
          <>
            {/* Line 1: status dot + name + pin + relative time */}
            <div className="item-row1">
              <span className={`sb-dot ${dotClass}`} />
              <span
                className="item-name"
                title={session.name}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  setRenaming(session.id)
                }}
              >
                {session.name}
              </span>
              {session.pinned && <PinIcon size={10} className="pin-mark" />}
              <span className="item-rel-time">{relTime}</span>
            </div>
            {/* Line 2: path + command chip */}
            <div className="item-row2">
              <span className="item-path" title={session.cwd}>
                {shortCwd(session.cwd)}
              </span>
              <span className="item-cmd-chip">{cmdDisplay}</span>
            </div>
          </>
        )}
      </div>

      {unread > 0 && (
        <span className="item-unread" title={`${unread} new`}>
          {unread > 99 ? '99+' : unread}
        </span>
      )}

      {/* Quick actions: absolutely positioned top-right, visible on hover/active */}
      <div className="item-actions" onClick={(e) => e.stopPropagation()}>
        {isRunning ? (
          <button className="sb-action-btn" title="Stop" onClick={() => stop(session.id)}>
            <StopIcon size={13} />
          </button>
        ) : (
          <button className="sb-action-btn" title="Start" onClick={() => start(session.id)}>
            <PlayIcon size={13} />
          </button>
        )}
        <button
          className="sb-action-btn"
          title="Focus"
          onClick={() => focusSessionLarge(session.id)}
        >
          <MaximizeIcon size={13} />
        </button>
        <button
          className={`sb-action-btn ${session.pinned ? 'sb-action-btn-on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={13} />
        </button>
      </div>
    </div>
  )
}

function SessionContextMenu({
  pos,
  session,
  onClose
}: {
  pos: MenuPos
  session: SessionMeta
  onClose: () => void
}): React.JSX.Element {
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)
  const duplicate = useStore((s) => s.duplicate)
  const togglePin = useStore((s) => s.togglePin)
  const openCwd = useStore((s) => s.openCwd)
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
  const requestRemove = useStore((s) => s.requestRemove)
  const run = (fn: () => void) => {
    fn()
    onClose()
  }
  const isRunning = session.status === 'running'

  return (
    <ContextMenu x={pos.x} y={pos.y} onClose={onClose}>
      <div className="menu-list">
        <button className="menu-item" onClick={() => run(() => focusSessionLarge(session.id))}>
          <MaximizeIcon size={14} /> Open large
        </button>
        {isRunning ? (
          <button className="menu-item" onClick={() => run(() => stop(session.id))}>
            <StopIcon size={14} /> Stop
          </button>
        ) : (
          <button className="menu-item" onClick={() => run(() => start(session.id))}>
            <PlayIcon size={14} /> Start
          </button>
        )}
        <button className="menu-item" onClick={() => run(() => restart(session.id))}>
          <RestartIcon size={14} /> Restart
        </button>
        <div className="menu-sep" />
        <button className="menu-item" onClick={() => run(() => setRenaming(session.id))}>
          <PencilIcon size={14} /> Rename
        </button>
        <button className="menu-item" onClick={() => run(() => openEditSession(session.id))}>
          <SettingsIcon size={14} /> Edit…
        </button>
        <button className="menu-item" onClick={() => run(() => duplicate(session.id))}>
          <DuplicateIcon size={14} /> Duplicate
        </button>
        <button className="menu-item" onClick={() => run(() => togglePin(session.id))}>
          <PinIcon size={14} /> {session.pinned ? 'Unpin' : 'Pin'}
        </button>
        <button className="menu-item" onClick={() => run(() => openCwd(session.id))}>
          <FolderIcon size={14} /> Open folder
        </button>
        <div className="menu-sep" />
        <button className="menu-item danger" onClick={() => run(() => requestRemove(session.id))}>
          <TrashIcon size={14} /> Delete session
        </button>
      </div>
    </ContextMenu>
  )
}
