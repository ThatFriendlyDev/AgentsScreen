import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { PopMenu } from '../../components/PopMenu'
import { RenameInput } from '../../components/RenameInput'
import { ColorPicker } from '../sessions/ColorPicker'
import { ActivityBadge } from './ActivityBadge'
import { TerminalPreview } from './TerminalPreview'
import { useSessionActivity } from './useSessionActivity'
import { relativeTime, shortCwd } from './format'
import {
  PlayIcon,
  StopIcon,
  RestartIcon,
  MaximizeIcon,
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

  return (
    <div
      className={`session-card ${isFocused ? 'focused' : ''} ${session.pinned ? 'pinned' : ''}`}
      style={{ ['--accent' as string]: session.color }}
      onClick={() => selectSession(session.id)}
      onDoubleClick={() => focusSessionLarge(session.id)}
    >
      <div className="card-head">
        <ActivityBadge state={state} />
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

      <div className="card-sub">
        <span className="card-cmd" title={session.command}>
          {session.command}
        </span>
        <span className="card-cwd" title={session.cwd}>
          {shortCwd(session.cwd)}
        </span>
      </div>

      <TerminalPreview sessionId={session.id} started={started} rows={12} />

      <div className="card-footer" onClick={(e) => e.stopPropagation()}>
        <span className="card-time" title="Last activity">
          {relativeTime(lastActive, Date.now())}
        </span>
        <div className="card-actions">
          <button className="icon-btn" title="Focus" onClick={() => selectSession(session.id)}>
            <FocusIcon size={14} />
          </button>
          <button className="icon-btn" title="Enlarge" onClick={() => focusSessionLarge(session.id)}>
            <MaximizeIcon size={14} />
          </button>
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
