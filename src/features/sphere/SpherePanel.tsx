import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { useStore } from '../../state/store'
import { activity, ACTIVITY_META } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { TerminalPreview } from '../dashboard/TerminalPreview'
import { ActivityChart } from './ActivityChart'
import { relativeTime, shortCwd, shortDuration, tokenEstimate } from '../dashboard/format'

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
  const { state, lastOutputAt } = useSessionActivity(session)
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
      {center ? (
        // The center panel is always the selected session, whose full interactive
        // terminal is already in the inspector — so instead of duplicating it,
        // show a glanceable status hero you can read across the room.
        <SphereHero session={session} state={state} lastOutputAt={lastOutputAt} />
      ) : (
        <TerminalPreview sessionId={session.id} started={started} rows={5} always={live} />
      )}
    </div>
  )
}

/** At-a-glance status for the focused (center) panel: activity, tokens, uptime. */
function SphereHero({
  session,
  state,
  lastOutputAt
}: {
  session: SessionMeta
  state: ActivityState
  lastOutputAt: number
}): React.JSX.Element {
  const now = Date.now()
  const running = session.status === 'running'
  return (
    <div className="sp-hero">
      <ActivityChart data={activity.history(session.id)} bars={28} />
      <div className="sp-hero-row">
        <span className={`sp-hero-state act-${state}`}>{ACTIVITY_META[state].label}</span>
        <span className="sp-hero-time">{relativeTime(lastOutputAt || session.lastActiveAt, now)}</span>
      </div>
      <div className="sp-hero-row">
        <span className="sp-hero-label">Tokens</span>
        <span className="sp-hero-val">
          {tokenEstimate(activity.printableBytes(session.id))} out ·{' '}
          {tokenEstimate(activity.inputBytes(session.id))} in
        </span>
      </div>
      <div className="sp-hero-row">
        {running ? (
          <>
            <span className="sp-hero-label">{session.pid ? `PID ${session.pid}` : 'Running'}</span>
            <span className="sp-hero-val">
              {session.startedAt ? `up ${shortDuration(now - session.startedAt)}` : '—'}
            </span>
          </>
        ) : (
          <>
            <span className="sp-hero-label">Status</span>
            <span className="sp-hero-val">
              {session.status === 'exited'
                ? `exited (${session.exitCode ?? '?'})`
                : session.status}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
