import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SessionPanel } from './SessionPanel'
import { EmptyWorkspace } from './EmptyWorkspace'
import { PlayIcon } from '../../components/Icons'

/** Two side-by-side compact panels (first two open sessions). */
export function SplitWorkspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const panelIds = useStore((s) => s.panelIds)

  const byId = new Map(sessions.map((s) => [s.id, s]))
  const panels = panelIds
    .map((id) => byId.get(id))
    .filter((s): s is SessionMeta => Boolean(s))
    .slice(0, 2)

  if (panels.length === 0) {
    return (
      <main className="workspace">
        <EmptyWorkspace />
      </main>
    )
  }

  const left = panels[0]
  const right = panels[1] ?? null

  return (
    <main className="workspace">
      <div className="workspace-split">
        <div className="split-col">
          <SessionPanel session={left} showMaximize={false} />
        </div>
        <div className="split-col">
          {right ? (
            <SessionPanel session={right} showMaximize={false} />
          ) : (
            <SplitPlaceholder />
          )}
        </div>
      </div>
    </main>
  )
}

function SplitPlaceholder(): React.JSX.Element {
  const openNewSession = useStore((s) => s.openNewSession)
  return (
    <div className="split-placeholder">
      <div className="split-placeholder-inner">
        <p className="split-placeholder-text">Open another session to compare</p>
        <button className="btn btn-sm" onClick={openNewSession}>
          <PlayIcon size={13} /> <span>New session</span>
        </button>
      </div>
    </div>
  )
}
