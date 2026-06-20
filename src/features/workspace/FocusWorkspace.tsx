import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SessionPanel } from './SessionPanel'
import { EmptyWorkspace } from './EmptyWorkspace'
import { ActivityBadge } from '../dashboard/ActivityBadge'
import { TerminalPreview } from '../dashboard/TerminalPreview'
import { useSessionActivity } from '../dashboard/useSessionActivity'

/** One large interactive terminal in the center + readable previews on the side. */
export function FocusWorkspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const focused = sessions.find((s) => s.id === focusedId) ?? sessions[0]

  if (!focused) {
    return (
      <main className="workspace">
        <EmptyWorkspace />
      </main>
    )
  }

  const others = sessions.filter((s) => s.id !== focused.id)
  return (
    <main className="workspace focus-workspace">
      <div className="focus-center">
        <SessionPanel session={focused} showMaximize={false} />
      </div>
      {others.length > 0 && (
        <aside className="focus-rail">
          {others.map((s) => (
            <FocusThumb key={s.id} session={s} />
          ))}
        </aside>
      )}
    </main>
  )
}

function FocusThumb({ session }: { session: SessionMeta }): React.JSX.Element {
  const selectSession = useStore((s) => s.selectSession)
  const started = useStore((s) => s.startedIds).has(session.id)
  const { state } = useSessionActivity(session)
  return (
    <button
      className="focus-thumb-card"
      style={{ ['--accent' as string]: session.color }}
      onClick={() => selectSession(session.id)}
      title={session.name}
    >
      <div className="focus-thumb-head">
        <ActivityBadge state={state} compact />
        <span className="focus-thumb-name">{session.name}</span>
      </div>
      <TerminalPreview sessionId={session.id} started={started} rows={6} />
    </button>
  )
}
