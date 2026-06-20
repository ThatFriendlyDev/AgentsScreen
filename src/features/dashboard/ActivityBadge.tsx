import { ACTIVITY_META } from '../../state/sessionActivity'
import type { ActivityState } from '../../types/workspace'

/** Colored activity pill (active / waiting / idle / errored / stopped …). */
export function ActivityBadge({
  state,
  compact = false
}: {
  state: ActivityState
  compact?: boolean
}): React.JSX.Element {
  const meta = ACTIVITY_META[state]
  return (
    <span className={`activity-badge ${meta.cls} ${compact ? 'compact' : ''}`} title={meta.label}>
      <span className="activity-pip" />
      {!compact && <span className="activity-label">{meta.label}</span>}
    </span>
  )
}
