import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SessionPanel } from './SessionPanel'
import { EmptyWorkspace } from './EmptyWorkspace'

function autoColumns(n: number): number {
  if (n <= 1) return 1
  if (n <= 4) return 2
  if (n <= 9) return 3
  return 4
}

/** Tiled grid of real interactive terminal panels. */
export function GridWorkspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const panelIds = useStore((s) => s.panelIds)
  const maximizedId = useStore((s) => s.maximizedId)
  const gridColumns = useStore((s) => s.gridColumns)

  const byId = new Map(sessions.map((s) => [s.id, s]))
  const panels = panelIds.map((id) => byId.get(id)).filter((s): s is SessionMeta => Boolean(s))

  if (panels.length === 0) {
    return (
      <main className="workspace">
        <EmptyWorkspace />
      </main>
    )
  }

  const maximized = maximizedId ? byId.get(maximizedId) : undefined
  if (maximized && panelIds.includes(maximized.id)) {
    return (
      <main className="workspace">
        <div className="workspace-grid" style={{ gridTemplateColumns: '1fr' }}>
          <SessionPanel session={maximized} />
        </div>
      </main>
    )
  }

  const cols = gridColumns > 0 ? gridColumns : autoColumns(panels.length)
  return (
    <main className="workspace">
      <div className="workspace-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {panels.map((s) => (
          <SessionPanel key={s.id} session={s} />
        ))}
      </div>
    </main>
  )
}
