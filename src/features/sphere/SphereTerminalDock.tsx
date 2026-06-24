import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { TerminalMount } from '../workspace/TerminalMount'
import { ResizeHandle } from '../../components/ResizeHandle'
import { PlayIcon } from '../../components/Icons'

function statusSummary(session: SessionMeta, state: ActivityState): string {
  switch (session.status) {
    case 'running':
      return state === 'active'
        ? 'Running (active output)'
        : state === 'waiting'
          ? 'Waiting for input'
          : state === 'starting'
            ? 'Starting…'
            : 'Running (idle)'
    case 'exited':
      return `Exited (code ${session.exitCode ?? '?'})`
    case 'error':
      return session.errorMessage ?? 'Error'
    default:
      return 'Stopped'
  }
}

/**
 * Full-width interactive terminal docked at the bottom of the Sphere wall for the
 * selected session. Height is user-resizable (drag the top edge) and persisted.
 * Mounts the same reparented xterm the inspector used, so the process + scrollback
 * survive the move.
 */
export function SphereTerminalDock({ session }: { session: SessionMeta }): React.JSX.Element {
  const height = useStore((s) => s.sphereTermHeight)
  const setSphereTermHeight = useStore((s) => s.setSphereTermHeight)
  const started = useStore((s) => s.startedIds).has(session.id)
  const start = useStore((s) => s.start)
  const { state } = useSessionActivity(session)
  const isRunning = session.status === 'running'

  return (
    <div className="sphere-term-dock" style={{ height }}>
      <ResizeHandle
        side="top"
        onResize={(clientY) => setSphereTermHeight(window.innerHeight - clientY)}
      />
      <div className="sphere-term-head">
        <span className="sphere-term-title" title={session.name}>
          {session.name}
        </span>
        {isRunning ? (
          <span className="live-dot">● Live</span>
        ) : (
          <span className="details-status-mini">{statusSummary(session, state)}</span>
        )}
      </div>
      {started ? (
        <div className="sphere-term-body">
          <TerminalMount sessionId={session.id} />
        </div>
      ) : (
        <div className="sphere-term-body sphere-term-empty">
          <p>Session not started.</p>
          <button className="btn btn-primary btn-sm" onClick={() => start(session.id)}>
            <PlayIcon size={14} /> Start to interact
          </button>
        </div>
      )}
    </div>
  )
}
