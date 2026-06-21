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
 * The DOM content for a floating sphere card — rendered inside a drei <Html>
 * placed in the 3D scene. `data-session-id` lets the scene resolve clicks.
 */
export function SpherePanel({
  session,
  center = false,
  live = true
}: {
  session: SessionMeta
  center?: boolean
  /** Render a live preview (front-facing panels); back panels skip it. */
  live?: boolean
}): React.JSX.Element {
  const started = useStore((s) => s.startedIds).has(session.id)
  const { state } = useSessionActivity(session)
  const badge = badgeFor(session, state)

  return (
    <div
      data-session-id={session.id}
      className={`sphere-panel ${center ? 'center' : 'orbit'} act-${state}`}
      style={{ ['--accent' as string]: session.color }}
    >
      <div className="sp-head">
        <span className="sp-dot" />
        <span className="sp-name">{session.name}</span>
        <span className={`sp-badge badge-${badge.toLowerCase()}`}>{badge}</span>
      </div>
      <div className="sp-cwd">{shortCwd(session.cwd)}</div>
      <TerminalPreview sessionId={session.id} started={started} rows={center ? 7 : 5} always={live} />
    </div>
  )
}
