import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { activity, ACTIVITY_META } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { relativeTime } from '../dashboard/format'
import { ActivityChart } from './ActivityChart'
import { StatusDot } from '../../components/StatusDot'
import {
  FocusIcon,
  RestartIcon,
  StopIcon,
  PlayIcon,
  DuplicateIcon,
  FolderIcon,
  PinIcon
} from '../../components/Icons'

function statusSummary(session: SessionMeta, state: ActivityState): string {
  switch (session.status) {
    case 'running':
      return state === 'active'
        ? 'Running (active output)'
        : state === 'waiting'
          ? 'Waiting for input'
          : state === 'starting'
            ? 'Starting…'
            : 'Running (idle)'
    case 'exited':
      return `Exited (code ${session.exitCode ?? '?'})`
    case 'error':
      return session.errorMessage ?? 'Error'
    default:
      return 'Stopped'
  }
}

const fmtK = (bytes: number): string => {
  const t = bytes / 4 // rough token estimate
  return t >= 1000 ? (t / 1000).toFixed(1) + 'k' : String(Math.round(t))
}

/** Right-hand details panel for the selected session (matches the mockup). */
export function SessionDetails({ session }: { session: SessionMeta }): React.JSX.Element {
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
  const lines = activity.getLines(session.id, 16)

  return (
    <aside className="details-panel">
      <div className="details-head">
        <h2 className="details-name" title={session.name}>
          {session.name}
        </h2>
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={15} />
        </button>
      </div>

      <div className="details-status">
        <StatusDot status={session.status} />
        <span className="details-status-label">{ACTIVITY_META[state].label.toUpperCase()}</span>
        {session.pid != null && <span className="details-pid">PID {session.pid}</span>}
      </div>

      <dl className="details-grid">
        <Row label="Command" value={session.command} mono />
        <Row label="Working Directory" value={session.cwd} mono />
        <Row label="Started" value={session.startedAt ? relativeTime(session.startedAt, now) : '—'} />
        <Row
          label="Last Activity"
          value={relativeTime(lastOutputAt || session.lastActiveAt, now)}
        />
        <Row label="Status" value={statusSummary(session, state)} />
        <Row
          label="Tokens (est.)"
          value={`${fmtK(activity.inputBytes(session.id))} in / ${fmtK(activity.bytes(session.id))} out`}
        />
      </dl>

      <div className="details-section-label">Activity</div>
      <ActivityChart data={activity.history(session.id)} />

      <div className="details-output-head">
        <span>Recent Output</span>
        {isRunning && <span className="live-dot">● Live</span>}
      </div>
      <div className="details-output">
        {lines.length ? (
          lines.map((l, i) => (
            <div className="preview-line" key={i}>
              {l || ' '}
            </div>
          ))
        ) : (
          <div className="preview-empty">no output yet</div>
        )}
      </div>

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
