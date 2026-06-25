import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { PopMenu } from '../../components/PopMenu'
import { RenameInput } from '../../components/RenameInput'
import { ColorPicker } from '../sessions/ColorPicker'
import { ActivityBadge } from './ActivityBadge'
import { TerminalPreview } from './TerminalPreview'
import { useSessionActivity } from './useSessionActivity'
import { relativeTime, shortCwd, tokenEstimate } from './format'
import { activity } from '../../state/sessionActivity'
import { StatusDot } from '../../components/StatusDot'
import { STATUS_LABEL } from '../../components/StatusDot'
import {
  PlayIcon,
  StopIcon,
  RestartIcon,
  FocusIcon,
  PinIcon,
  FolderIcon,
  DuplicateIcon,
  EraseIcon,
  CopyIcon,
  TrashIcon,
  PencilIcon,
  SettingsIcon
} from '../../components/Icons'

/** A live, controllable session card in the Mission Control dashboard. */
export function SessionCard({ session }: { session: SessionMeta }): React.JSX.Element {
  const focusedId = useStore((s) => s.focusedId)
  const renamingId = useStore((s) => s.renamingId)
  useStore((s) => s.nowTick) // re-render each second for relative time
  const started = useStore((s) => s.startedIds).has(session.id)
  const { state, unread, lastOutputAt } = useSessionActivity(session)

  const selectSession = useStore((s) => s.selectSession)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)
  const duplicate = useStore((s) => s.duplicate)
  const togglePin = useStore((s) => s.togglePin)
  const openCwd = useStore((s) => s.openCwd)
  const requestRemove = useStore((s) => s.requestRemove)
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
  const rename = useStore((s) => s.rename)
  const clearTerminal = useStore((s) => s.clearTerminal)
  const copyOutput = useStore((s) => s.copyOutput)
  const setColor = useStore((s) => s.setColor)

  const isFocused = focusedId === session.id
  const isRenaming = renamingId === session.id
  const isRunning = session.status === 'running'
  const lastActive = Math.max(lastOutputAt, session.lastActiveAt)
  const tokEstimate = tokenEstimate(activity.bytes(session.id))

  return (
    <div
      className={`session-card ${isFocused ? 'focused' : ''} ${session.pinned ? 'pinned' : ''}`}
      style={{ ['--accent' as string]: session.color }}
      onClick={() => selectSession(session.id)}
      onDoubleClick={() => focusSessionLarge(session.id)}
    >
      {/* Header: dot + name + pin + status badge */}
      <div className="card-head">
        <StatusDot status={session.status} size={8} />
        {isRenaming ? (
          <RenameInput
            initial={session.name}
            onCommit={(n) => rename(session.id, n)}
            onCancel={() => setRenaming(null)}
          />
        ) : (
          <span
            className="card-name"
            title={session.name}
            onDoubleClick={(e) => {
              e.stopPropagation()
              setRenaming(session.id)
            }}
          >
            {session.pinned && <PinIcon size={11} className="pin-mark" />}
            {session.name}
          </span>
        )}
        {unread > 0 && (
          <span className="unread-badge" title={`${unread} new output chunks`}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
        <span className={`card-status-badge card-status-badge-${session.status}`}>
          {STATUS_LABEL[session.status]}
        </span>
        <div className="card-head-actions" onClick={(e) => e.stopPropagation()}>
          <button
            className={`icon-btn ${session.pinned ? 'on' : ''}`}
            title={session.pinned ? 'Unpin' : 'Pin'}
            onClick={() => togglePin(session.id)}
          >
            <PinIcon size={13} />
          </button>
          <PopMenu
            align="right"
            trigger={(toggle) => (
              <button className="icon-btn" title="More" onClick={toggle}>
                <span className="more-dots">⋯</span>
              </button>
            )}
          >
            {(close) => (
              <div className="menu-list">
                <MenuItem icon={<PencilIcon size={14} />} label="Rename" onClick={() => { setRenaming(session.id); close() }} />
                <MenuItem icon={<SettingsIcon size={14} />} label="Edit…" onClick={() => { openEditSession(session.id); close() }} />
                <MenuItem icon={<DuplicateIcon size={14} />} label="Duplicate" onClick={() => { duplicate(session.id); close() }} />
                <div className="menu-sep" />
                <MenuItem icon={<EraseIcon size={14} />} label="Clear terminal" onClick={() => { clearTerminal(session.id); close() }} />
                <MenuItem icon={<CopyIcon size={14} />} label="Copy output" onClick={() => { copyOutput(session.id); close() }} />
                <MenuItem icon={<FolderIcon size={14} />} label="Open folder" onClick={() => { openCwd(session.id); close() }} />
                <div className="menu-sep" />
                <div className="menu-label">Accent</div>
                <div className="menu-colors">
                  <ColorPicker value={session.color} onChange={(c) => setColor(session.id, c)} />
                </div>
                <div className="menu-sep" />
                <button className="menu-item danger" onClick={() => { requestRemove(session.id); close() }}>
                  <TrashIcon size={14} /> Delete session
                </button>
              </div>
            )}
          </PopMenu>
        </div>
      </div>

      {/* Path row (mono) */}
      <div className="card-path-row">
        <span className="card-cwd" title={session.cwd}>
          {shortCwd(session.cwd)}
        </span>
      </div>

      {/* Command + branch chips */}
      <div className="card-chips-row">
        <span className="card-cmd-chip" title={session.command}>
          {session.command}
        </span>
      </div>

      {/* Activity badge (hidden visually but kept for smoke selector) */}
      <div className="card-activity-row">
        <ActivityBadge state={state} compact />
      </div>

      {/* Terminal preview */}
      <TerminalPreview sessionId={session.id} started={started} rows={8} />

      {/* Footer: tok total + relative activity | hover actions */}
      <div className="card-footer" onClick={(e) => e.stopPropagation()}>
        <span className="card-tok" title="Token estimate">
          <span className="card-tok-value">{tokEstimate}</span>
          <span className="card-tok-label"> tok</span>
        </span>
        <span className="card-time" title="Last activity">
          {relativeTime(lastActive, Date.now())}
        </span>
        <div className="card-hover-actions">
          {isRunning ? (
            <button className="card-action-btn" title="Stop" onClick={() => stop(session.id)}>
              <StopIcon size={13} />
            </button>
          ) : (
            <button className="card-action-btn" title="Start" onClick={() => start(session.id)}>
              <PlayIcon size={13} />
            </button>
          )}
          <button className="card-action-btn" title="Focus" onClick={() => focusSessionLarge(session.id)}>
            <FocusIcon size={13} />
          </button>
          <button className="card-action-btn" title="Restart" onClick={() => restart(session.id)}>
            <RestartIcon size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button className="menu-item" onClick={onClick}>
      {icon} {label}
    </button>
  )
}
