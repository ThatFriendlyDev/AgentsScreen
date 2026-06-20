import { memo } from 'react'
import { useStore } from '../../state/store'
import type { SessionEvent } from '../../types/workspace'
import { relativeTime } from '../dashboard/format'

const KIND_META: Record<SessionEvent['kind'], { label: string; cls: string }> = {
  created: { label: 'created', cls: 'ev-created' },
  started: { label: 'started', cls: 'ev-started' },
  stopped: { label: 'stopped', cls: 'ev-stopped' },
  exited: { label: 'exited', cls: 'ev-exited' },
  error: { label: 'error', cls: 'ev-error' }
}

/** Chronological lifecycle/activity event feed across all sessions. */
export function LogsView(): React.JSX.Element {
  const events = useStore((s) => s.events)
  const sessions = useStore((s) => s.sessions)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  useStore((s) => s.nowTick) // refresh relative times
  const now = Date.now()
  const liveById = new Map(sessions.map((s) => [s.id, s]))

  return (
    <main className="workspace logs-view">
      <div className="logs-header">
        <span className="logs-title">Activity Log</span>
        <span className="logs-count">{events.length} events</span>
      </div>
      <div className="logs-body">
        {events.length === 0 ? (
          <div className="logs-empty">
            No events yet. Session start / stop / exit / error events appear here as they happen.
          </div>
        ) : (
          <table className="logs-table">
            <tbody>
              {events.map((e) => {
                const live = liveById.get(e.sessionId)
                return (
                  <LogRow
                    key={e.id}
                    event={e}
                    name={live ? live.name : e.name}
                    color={live ? live.color : e.color}
                    time={relativeTime(e.at, now)}
                    focus={focusSessionLarge}
                  />
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </main>
  )
}

/** Memoized so the 1s tick only re-renders rows whose relative time changed. */
const LogRow = memo(function LogRow({
  event,
  name,
  color,
  time,
  focus
}: {
  event: SessionEvent
  name: string
  color: string
  time: string
  focus: (id: string) => void
}): React.JSX.Element {
  const meta = KIND_META[event.kind]
  return (
    <tr className="logs-row" onClick={() => focus(event.sessionId)}>
      <td className="logs-time">{time}</td>
      <td className="logs-session">
        <span className="logs-dot" style={{ background: color }} />
        {name}
      </td>
      <td className="logs-kind">
        <span className={`ev-tag ${meta.cls}`}>{meta.label}</span>
      </td>
      <td className="logs-detail" title={event.detail}>
        {event.detail}
      </td>
    </tr>
  )
})
