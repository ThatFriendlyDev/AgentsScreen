import { memo } from 'react'
import { useStore } from '../../state/store'
import type { SessionEvent } from '../../types/workspace'
import { CloseIcon, LogsIcon } from '../../components/Icons'

/** Map SessionEvent kind → drawer display level and dot color. */
const LEVEL_META: Record<
  SessionEvent['kind'],
  { level: 'ok' | 'info' | 'error' | 'muted'; label: string }
> = {
  created: { level: 'info', label: 'created' },
  started: { level: 'ok', label: 'started' },
  stopped: { level: 'muted', label: 'stopped' },
  exited: { level: 'muted', label: 'exited' },
  error: { level: 'error', label: 'error' }
}

const LEVEL_COLOR: Record<'ok' | 'info' | 'error' | 'muted', string> = {
  ok: '#4ade80',
  info: '#5ed5e6',
  error: '#fb7185',
  muted: '#7c89a8'
}

/**
 * Global activity-log bottom drawer (206px, collapsible).
 * Shows the cross-session event stream newest-first.
 * Toggled by the Logs toolbar button; Esc also collapses it.
 */
export function LogsDrawer(): React.JSX.Element {
  const events = useStore((s) => s.events)
  const sessions = useStore((s) => s.sessions)
  const closeLogs = useStore((s) => s.closeLogs)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  useStore((s) => s.nowTick) // refresh relative times
  const now = Date.now()
  const liveById = new Map(sessions.map((s) => [s.id, s]))

  return (
    <div className="logs-drawer" role="complementary" aria-label="Activity Log">
      <div className="logs-drawer-header">
        <LogsIcon size={14} />
        <span className="logs-drawer-title">Activity Log</span>
        <span className="logs-drawer-count">{events.length} events</span>
        <div className="logs-drawer-spacer" />
        <button className="icon-btn logs-drawer-close" onClick={closeLogs} title="Close (Esc)">
          <CloseIcon size={14} />
        </button>
      </div>
      <div className="logs-drawer-body">
        {events.length === 0 ? (
          <div className="logs-drawer-empty">
            No events yet — session start / stop / exit / error events appear here as they happen.
          </div>
        ) : (
          <table className="logs-drawer-table">
            <tbody>
              {events.map((e) => {
                const live = liveById.get(e.sessionId)
                return (
                  <DrawerRow
                    key={e.id}
                    event={e}
                    name={live ? live.name : e.name}
                    now={now}
                    focus={focusSessionLarge}
                  />
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

const DrawerRow = memo(function DrawerRow({
  event,
  name,
  now,
  focus
}: {
  event: SessionEvent
  name: string
  now: number
  focus: (id: string) => void
}): React.JSX.Element {
  const meta = LEVEL_META[event.kind]
  const color = LEVEL_COLOR[meta.level]
  const elapsed = Math.floor((now - event.at) / 1000)
  const timeLabel =
    elapsed < 60
      ? `${elapsed}s ago`
      : elapsed < 3600
        ? `${Math.floor(elapsed / 60)}m ago`
        : `${Math.floor(elapsed / 3600)}h ago`

  return (
    <tr className="logs-drawer-row" onClick={() => focus(event.sessionId)} title={event.detail}>
      <td className="logs-drawer-time">{timeLabel}</td>
      <td className="logs-drawer-level">
        <span className="logs-drawer-dot" style={{ background: color }} />
        <span className="logs-drawer-kind" style={{ color }}>
          {meta.label}
        </span>
      </td>
      <td className="logs-drawer-session">{name}</td>
      <td className="logs-drawer-msg">{event.detail || '–'}</td>
    </tr>
  )
})
