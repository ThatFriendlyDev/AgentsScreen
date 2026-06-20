import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SessionPanel } from './SessionPanel'
import { EmptyWorkspace } from './EmptyWorkspace'

/** Up to 4 panels as equal side-by-side columns. */
export function SplitWorkspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const panelIds = useStore((s) => s.panelIds)

  const byId = new Map(sessions.map((s) => [s.id, s]))
  const panels = panelIds
    .map((id) => byId.get(id))
    .filter((s): s is SessionMeta => Boolean(s))
    .slice(0, 4)

  if (panels.length === 0) {
    return (
      <main className="workspace">
        <EmptyWorkspace />
      </main>
    )
  }

  return (
    <main className="workspace">
      <div className="workspace-split">
        {panels.map((s) => (
          <div className="split-col" key={s.id}>
            <SessionPanel session={s} showMaximize={false} />
          </div>
        ))}
      </div>
    </main>
  )
}
