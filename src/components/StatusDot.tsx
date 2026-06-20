import type { SessionStatus } from '../types/session'

export const STATUS_LABEL: Record<SessionStatus, string> = {
  running: 'Running',
  stopped: 'Stopped',
  exited: 'Exited',
  error: 'Error'
}

/** Small colored status indicator used in panels, the sidebar, and the sphere. */
export function StatusDot({
  status,
  size = 9
}: {
  status: SessionStatus
  size?: number
}): React.JSX.Element {
  return (
    <span
      className={`status-dot status-${status}`}
      style={{ width: size, height: size }}
      title={STATUS_LABEL[status]}
      aria-label={STATUS_LABEL[status]}
    />
  )
}
