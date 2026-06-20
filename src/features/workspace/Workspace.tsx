import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SessionPanel } from './SessionPanel'
import { StatusDot } from '../../components/StatusDot'
import { SphereNavigator } from '../sphere/SphereNavigator'
import { PlusIcon, PlayIcon, SphereIcon } from '../../components/Icons'

/** Compute a pleasant column count for N grid panels. */
function autoColumns(n: number): number {
  if (n <= 1) return 1
  if (n <= 4) return 2
  if (n <= 9) return 3
  return 4
}

export function Workspace(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const mode = useStore((s) => s.mode)
  const panelIds = useStore((s) => s.panelIds)
  const focusedId = useStore((s) => s.focusedId)
  const maximizedId = useStore((s) => s.maximizedId)
  const sphereVisible = useStore((s) => s.sphereVisible)

  const byId = new Map(sessions.map((s) => [s.id, s]))
  const panels = panelIds.map((id) => byId.get(id)).filter((s): s is SessionMeta => Boolean(s))

  // Sphere is a full mode of its own.
  if (mode === 'sphere') {
    return (
      <main className="workspace">
        <SphereNavigator />
      </main>
    )
  }

  // Overview = gallery of ALL sessions.
  if (mode === 'overview') {
    return (
      <main className="workspace">
        <OverviewView sessions={sessions} />
        {sphereVisible && <SphereOverlay />}
      </main>
    )
  }

  // Terminal modes (grid / focus / split).
  if (panels.length === 0) {
    return (
      <main className="workspace">
        <EmptyWorkspace hasSessions={sessions.length > 0} />
        {sphereVisible && <SphereOverlay />}
      </main>
    )
  }

  // A maximized panel temporarily fills the workspace.
  const maximized = maximizedId ? byId.get(maximizedId) : undefined
  if (maximized && panelIds.includes(maximized.id)) {
    return (
      <main className="workspace">
        <div className="workspace-grid" style={{ gridTemplateColumns: '1fr' }}>
          <SessionPanel session={maximized} />
        </div>
        {sphereVisible && <SphereOverlay />}
      </main>
    )
  }

  return (
    <main className="workspace">
      {mode === 'grid' && <GridView panels={panels} />}
      {mode === 'focus' && <FocusView panels={panels} focusedId={focusedId} />}
      {mode === 'split' && <SplitView panels={panels} />}
      {sphereVisible && <SphereOverlay />}
    </main>
  )
}

function GridView({ panels }: { panels: SessionMeta[] }): React.JSX.Element {
  const gridColumns = useStore((s) => s.gridColumns)
  const cols = gridColumns > 0 ? gridColumns : autoColumns(panels.length)
  return (
    <div className="workspace-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {panels.map((s) => (
        <SessionPanel key={s.id} session={s} />
      ))}
    </div>
  )
}

function FocusView({
  panels,
  focusedId
}: {
  panels: SessionMeta[]
  focusedId: string | null
}): React.JSX.Element {
  const focusSession = useStore((s) => s.focusSession)
  const big = panels.find((s) => s.id === focusedId) ?? panels[0]
  const rest = panels.filter((s) => s.id !== big.id)
  return (
    <div className="workspace-focus">
      <div className="focus-main">
        <SessionPanel session={big} />
      </div>
      {rest.length > 0 && (
        <div className="focus-strip">
          {rest.map((s) => (
            <button
              key={s.id}
              className="focus-thumb"
              style={{ ['--accent' as string]: s.color }}
              onClick={() => focusSession(s.id)}
              title={s.name}
            >
              <StatusDot status={s.status} size={8} />
              <span className="focus-thumb-name">{s.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SplitView({ panels }: { panels: SessionMeta[] }): React.JSX.Element {
  // Equal vertical splits (columns). Capped so individual terminals stay usable.
  const shown = panels.slice(0, 4)
  return (
    <div className="workspace-split">
      {shown.map((s) => (
        <div className="split-col" key={s.id}>
          <SessionPanel session={s} showMaximize={false} />
        </div>
      ))}
    </div>
  )
}

function OverviewView({ sessions }: { sessions: SessionMeta[] }): React.JSX.Element {
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const start = useStore((s) => s.start)
  const openNewSession = useStore((s) => s.openNewSession)

  if (sessions.length === 0) return <EmptyWorkspace hasSessions={false} />

  return (
    <div className="overview">
      <div className="overview-grid">
        {sessions.map((s) => (
          <button
            key={s.id}
            className="overview-card"
            style={{ ['--accent' as string]: s.color }}
            onDoubleClick={() => focusSessionLarge(s.id)}
            onClick={() => focusSessionLarge(s.id)}
          >
            <div className="overview-card-head">
              <StatusDot status={s.status} />
              <span className="overview-card-name">
                {s.pinned ? '★ ' : ''}
                {s.name}
              </span>
            </div>
            <div className="overview-card-cmd">{s.command}</div>
            <div className="overview-card-cwd">{s.cwd}</div>
            {s.status !== 'running' && (
              <span
                className="overview-card-start"
                onClick={(e) => {
                  e.stopPropagation()
                  start(s.id)
                }}
              >
                <PlayIcon size={13} /> Start
              </span>
            )}
          </button>
        ))}
        <button className="overview-card overview-add" onClick={openNewSession}>
          <PlusIcon size={22} />
          <span>New session</span>
        </button>
      </div>
    </div>
  )
}

function EmptyWorkspace({ hasSessions }: { hasSessions: boolean }): React.JSX.Element {
  const openNewSession = useStore((s) => s.openNewSession)
  const setMode = useStore((s) => s.setMode)
  return (
    <div className="empty-workspace">
      <h1>{hasSessions ? 'No panels open' : 'No agent sessions yet'}</h1>
      <p>
        {hasSessions
          ? 'Open a session from the sidebar or the 3D sphere to see it here.'
          : 'Create a Claude Code session to launch an interactive terminal.'}
      </p>
      <div className="empty-actions">
        <button className="btn btn-primary" onClick={openNewSession}>
          <PlusIcon /> <span>New session</span>
        </button>
        {hasSessions && (
          <button className="btn" onClick={() => setMode('sphere')}>
            <SphereIcon /> <span>Open sphere</span>
          </button>
        )}
      </div>
    </div>
  )
}

/** Floating mini 3D navigator shown over terminal/overview modes. */
function SphereOverlay(): React.JSX.Element {
  const toggleSphere = useStore((s) => s.toggleSphere)
  return (
    <div className="sphere-overlay">
      <div className="sphere-overlay-head">
        <span>Navigator</span>
        <button className="icon-btn" title="Hide" onClick={toggleSphere}>
          ×
        </button>
      </div>
      <div className="sphere-overlay-canvas">
        <SphereNavigator mini />
      </div>
    </div>
  )
}
