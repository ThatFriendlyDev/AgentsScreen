import { forwardRef } from 'react'
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { useStore } from '../../state/store'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { TerminalPreview } from '../dashboard/TerminalPreview'
import { shortCwd } from '../dashboard/format'

function badgeFor(session: SessionMeta, state: ActivityState): string {
  if (session.status === 'error') return 'ERROR'
  if (session.status === 'exited') return 'EXITED'
  if (session.status === 'stopped') return 'STOPPED'
  if (state === 'waiting') return 'WAITING'
  if (state === 'idle') return 'IDLE'
  return 'ACTIVE'
}

/**
 * A floating terminal card on the sphere. Presentational + `data-session-id`
 * (the stage handles click/drag and animates the transform via the ref).
 */
export const SpherePanel = forwardRef<HTMLDivElement, { session: SessionMeta; center?: boolean }>(
  function SpherePanel({ session, center = false }, ref) {
    const started = useStore((s) => s.startedIds).has(session.id)
    const focusedId = useStore((s) => s.focusedId)
    // The center card is the de-facto selected session even if focusedId is stale.
    const focused = center || focusedId === session.id
    const { state } = useSessionActivity(session)
    const badge = badgeFor(session, state)

    return (
      <div
        ref={ref}
        data-session-id={session.id}
        className={`sphere-panel ${center ? 'center' : 'orbit'} ${focused ? 'focused' : ''} act-${state}`}
        style={{ ['--accent' as string]: session.color }}
      >
        <div className="sp-head">
          <span className="sp-dot" />
          <span className="sp-name">{session.name}</span>
          <span className={`sp-badge badge-${badge.toLowerCase()}`}>{badge}</span>
        </div>
        <div className="sp-cwd">{shortCwd(session.cwd)}</div>
        <TerminalPreview sessionId={session.id} started={started} rows={center ? 9 : 6} />
      </div>
    )
  }
)
