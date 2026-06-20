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
  const selectSession = useStore((s) => s.selectSession)
  useStore((s) => s.nowTick) // refresh relative times
  const now = Date.now()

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
              {events.map((e) => (
                <tr key={e.id} className="logs-row" onClick={() => selectSession(e.sessionId)}>
                  <td className="logs-time">{relativeTime(e.at, now)}</td>
                  <td className="logs-session">
                    <span className="logs-dot" style={{ background: e.color }} />
                    {e.name}
                  </td>
                  <td className="logs-kind">
                    <span className={`ev-tag ${KIND_META[e.kind].cls}`}>{KIND_META[e.kind].label}</span>
                  </td>
                  <td className="logs-detail" title={e.detail}>
                    {e.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  )
}
