import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { activity, ACTIVITY_META } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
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

/** The four meaningful states shown on non-selected (orbit) panels. */
type PanelState = 'running' | 'waiting' | 'idle' | 'stopped'

/** Collapse the app's internal activity states into the four panel states. */
function panelState(session: SessionMeta, state: ActivityState): PanelState {
  if (session.status !== 'running') return 'stopped' // covers stopped / exited / error
  if (state === 'waiting') return 'waiting'
  if (state === 'idle') return 'idle'
  return 'running' // covers active + starting
}

const STATE_COLOR: Record<PanelState, string> = {
  running: 'var(--green)',
  waiting: 'var(--amber)',
  idle: 'var(--blue)',
  stopped: 'var(--text-dim)'
}

const STATE_LABEL: Record<PanelState, string> = {
  running: 'Running',
  waiting: 'Waiting for input',
  idle: 'Idle',
  stopped: 'Stopped'
}

/**
 * The DOM content for a floating sphere card — rendered inside a drei <Html>
 * placed in the 3D scene. `data-session-id` lets the scene resolve clicks.
 *
 * The center (selected) panel keeps a glanceable status hero and the session's
 * accent color. Non-selected (orbit) panels show a calm name/status/description/
 * directory summary, and their color encodes status (running/waiting/idle/stopped).
 */
export function SpherePanel({
  session,
  center = false
}: {
  session: SessionMeta
  center?: boolean
}): React.JSX.Element {
  const { state, lastOutputAt } = useSessionActivity(session)

  if (center) {
    const badge = badgeFor(session, state)
    return (
      <div
        data-session-id={session.id}
        className={`sphere-panel center act-${state}`}
        style={{ ['--accent' as string]: session.color }}
      >
        <div className="sp-head">
          <span className="sp-dot" />
          <span className="sp-name">{session.name}</span>
          <span className={`sp-badge badge-${badge.toLowerCase()}`}>{badge}</span>
        </div>
        <div className="sp-cwd">{shortCwd(session.cwd)}</div>
        <SphereHero session={session} state={state} lastOutputAt={lastOutputAt} />
      </div>
    )
  }

  const ps = panelState(session, state)
  return (
    <div
      data-session-id={session.id}
      className={`sphere-panel orbit act-${state} ps-${ps}`}
      style={{ ['--accent' as string]: STATE_COLOR[ps] }}
    >
      <div className="sp-head">
        <span className="sp-dot" />
        <span className="sp-name">{session.name}</span>
        <span className="sp-status">{STATE_LABEL[ps]}</span>
      </div>
      <div className="sp-info">
        {session.description ? (
          <p className="sp-desc">{session.description}</p>
        ) : (
          <p className="sp-desc sp-desc-empty">No description</p>
        )}
        <div className="sp-cwd">{shortCwd(session.cwd)}</div>
      </div>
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
