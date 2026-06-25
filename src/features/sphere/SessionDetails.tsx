import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { activity, ACTIVITY_META } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { relativeTime, tokenEstimate } from '../dashboard/format'
import { ActivityChart } from './ActivityChart'
import { StatusDot } from '../../components/StatusDot'
import { ResizeHandle } from '../../components/ResizeHandle'
import { InspectorFields } from './InspectorFields'
import {
  FocusIcon,
  RestartIcon,
  StopIcon,
  PlayIcon,
  DuplicateIcon,
  FolderIcon,
  PinIcon
} from '../../components/Icons'

/**
 * Right-hand details panel for the selected session: editable identity fields,
 * status, metrics, and actions. The interactive terminal lives in the Sphere
 * view's bottom dock (SphereTerminalDock), not here. Resizable via the left-edge
 * handle.
 */
export function SessionDetails({
  session,
  width,
  onResize
}: {
  session: SessionMeta
  width: number
  onResize: (clientX: number) => void
}): React.JSX.Element {
  const { state, lastOutputAt } = useSessionActivity(session)
  useStore((s) => s.nowTick)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const restart = useStore((s) => s.restart)
  const stop = useStore((s) => s.stop)
  const start = useStore((s) => s.start)
  const duplicate = useStore((s) => s.duplicate)
  const openCwd = useStore((s) => s.openCwd)
  const togglePin = useStore((s) => s.togglePin)

  const isRunning = session.status === 'running'
  const now = Date.now()

  return (
    <aside className="details-panel" style={{ width }}>
      <ResizeHandle side="left" onResize={onResize} />

      <InspectorFields key={session.id} session={session} />

      <div className="details-status">
        <StatusDot status={session.status} />
        <span className="details-status-label">{ACTIVITY_META[state].label.toUpperCase()}</span>
        {!!session.pid && <span className="details-pid">PID {session.pid}</span>}
      </div>

      <dl className="details-grid">
        <Row label="Command" value={session.command} mono />
        <Row label="Started" value={session.startedAt ? relativeTime(session.startedAt, now) : '—'} />
        <Row
          label="Last Activity"
          value={relativeTime(lastOutputAt || session.lastActiveAt, now)}
        />
        <Row
          label="Tokens (est.)"
          value={`${tokenEstimate(activity.inputBytes(session.id))} in / ${tokenEstimate(activity.printableBytes(session.id))} out`}
        />
      </dl>

      <ActivityChart data={activity.history(session.id)} />

      <div className="details-actions">
        <button className="btn btn-primary" onClick={() => focusSessionLarge(session.id)}>
          <FocusIcon size={15} /> Focus
        </button>
        <button className="btn" onClick={() => restart(session.id)}>
          <RestartIcon size={15} /> Restart
        </button>
        {isRunning ? (
          <button className="btn btn-stop" onClick={() => stop(session.id)}>
            <StopIcon size={15} /> Stop
          </button>
        ) : (
          <button className="btn" onClick={() => start(session.id)}>
            <PlayIcon size={15} /> Start
          </button>
        )}
        <button className="btn" onClick={() => duplicate(session.id)}>
          <DuplicateIcon size={15} /> Duplicate
        </button>
        <button className="btn" onClick={() => openCwd(session.id)}>
          <FolderIcon size={15} /> Open Dir
        </button>
        <button
          className={`btn ${session.pinned ? 'active' : ''}`}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={15} /> Pin
        </button>
      </div>
    </aside>
  )
}

function Row({
  label,
  value,
  mono
}: {
  label: string
  value: string
  mono?: boolean
}): React.JSX.Element {
  return (
    <div className="details-row">
      <dt>{label}</dt>
      <dd className={mono ? 'mono' : ''} title={value}>
        {value}
      </dd>
    </div>
  )
}
