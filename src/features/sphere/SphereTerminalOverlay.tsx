import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { StatusDot } from '../../components/StatusDot'
import { TerminalMount } from '../workspace/TerminalMount'
import { PlayIcon, RestartIcon, CloseIcon } from '../../components/Icons'

function statusLabel(session: SessionMeta): string {
  switch (session.status) {
    case 'running':
      return 'Running'
    case 'error':
      return 'Error'
    case 'exited':
      return `Exited (code ${session.exitCode ?? '?'})`
    default:
      return 'Stopped'
  }
}

/**
 * Terminal overlay that slides up across the lower ~43% of the Sphere view for
 * the selected (centred) node. Same per-status content as the Workspace panel:
 * a live interactive terminal + the reparented xterm when running, an error
 * strip + Restart when errored, or a Start CTA otherwise. The ✕ deselects (so
 * the centred node animates back to its surface position).
 *
 * Exactly one of these is mounted at a time (only for the selected session), so
 * the single-instance reparented xterm is never double-mounted.
 */
export function SphereTerminalOverlay({ session }: { session: SessionMeta }): React.JSX.Element {
  const started = useStore((s) => s.startedIds).has(session.id)
  const start = useStore((s) => s.start)
  const restart = useStore((s) => s.restart)
  const deselect = useStore((s) => s.deselect)
  const isRunning = session.status === 'running'
  const isError = session.status === 'error'

  return (
    <div className="sphere-term-overlay">
      <div className="sphere-term-head">
        <StatusDot status={session.status} />
        <span className="sphere-term-title" title={session.name}>
          {session.name}
        </span>
        <span className={`sphere-term-status st-${session.status}`}>{statusLabel(session)}</span>
        <button className="icon-btn sphere-term-close" title="Deselect" onClick={() => deselect()}>
          <CloseIcon size={14} />
        </button>
      </div>

      {isError && session.errorMessage && (
        <div className="sphere-term-error">
          <span className="sphere-term-error-msg">{session.errorMessage}</span>
          <button className="btn btn-sm btn-stop" onClick={() => restart(session.id)}>
            <RestartIcon size={13} /> Restart
          </button>
        </div>
      )}

      {isRunning && started ? (
        <div className="sphere-term-body">
          <TerminalMount sessionId={session.id} />
        </div>
      ) : (
        <div className="sphere-term-body sphere-term-empty">
          {isError ? (
            <>
              <p>Session failed to start.</p>
              <button className="btn btn-primary btn-sm" onClick={() => restart(session.id)}>
                <RestartIcon size={14} /> Retry
              </button>
            </>
          ) : (
            <>
              <p>
                {session.status === 'exited' ? 'Session exited.' : 'Session not started.'}{' '}
                <code className="sphere-term-cmd">{session.command}</code>
              </p>
              <button className="btn btn-primary btn-sm" onClick={() => start(session.id)}>
                <PlayIcon size={14} /> Start session
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
