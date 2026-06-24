import { Canvas } from '@react-three/fiber'
import { useStore } from '../../state/store'
import { SphereScene } from './SphereScene'
import { SessionDetails } from './SessionDetails'
import { SphereTerminalDock } from './SphereTerminalDock'
import { ResizeHandle } from '../../components/ResizeHandle'
import { PlusIcon } from '../../components/Icons'

/**
 * The Sphere view: a curved 3D "mission-control wall" (React Three Fiber) of
 * readable live terminal cards. The focused agent is the large center panel;
 * the others wrap left/right (and into upper/lower rows) on a shallow arc.
 * Drag to rotate, scroll to zoom, click to select, double-click to focus,
 * click empty space to deselect.
 */
export function SphereView(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const deselect = useStore((s) => s.deselect)
  const openNewSession = useStore((s) => s.openNewSession)
  const detailsWidth = useStore((s) => s.detailsWidth)
  const setDetailsWidth = useStore((s) => s.setDetailsWidth)

  const selected = sessions.find((s) => s.id === focusedId) ?? null
  // Right panel's left edge: width = window width − pointer x.
  const onDetailsResize = (clientX: number): void => setDetailsWidth(window.innerWidth - clientX)

  return (
    <main className="workspace sphere-view">
      <div className="sphere-area">
        <div className="sphere-stage">
          <Canvas
            className="sphere-canvas"
            camera={{ position: [0, 0, 15.5], fov: 32 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              // Let the GPU context auto-restore instead of going permanently blank
              // if it is ever lost (e.g. heavy view switching / GPU reset).
              gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault())
            }}
            onPointerMissed={(e) => {
              // R3F's native click listener runs before React delegation, so a
              // panel click would otherwise fire this too. Ignore clicks that
              // landed on a panel; only true empty-space clicks deselect.
              const t = e.target as HTMLElement | null
              if (t?.closest?.('[data-session-id]')) return
              deselect()
            }}
          >
            <color attach="background" args={['#070a12']} />
            <fog attach="fog" args={['#070a12', 16, 30]} />
            {sessions.length > 0 && <SphereScene />}
          </Canvas>

          {sessions.length === 0 && (
            <div className="sphere-empty">
              <p>No sessions yet — create one to populate the wall.</p>
              <button className="btn btn-primary" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            </div>
          )}

          {sessions.length > 0 && (
            <div className="sphere-count">
              {sessions.length} session{sessions.length === 1 ? '' : 's'}
              {sessions.length > 9 ? ` · showing 9 (drag for more)` : ''}
            </div>
          )}

          <div className="sphere-hint">
            Drag to rotate • Scroll to zoom • Click a panel to select • Double-click to focus • Click
            empty space to deselect
          </div>
        </div>

        {selected && <SphereTerminalDock session={selected} />}
      </div>

      {selected ? (
        <SessionDetails session={selected} width={detailsWidth} onResize={onDetailsResize} />
      ) : (
        <aside className="details-panel details-empty" style={{ width: detailsWidth }}>
          <ResizeHandle side="left" onResize={onDetailsResize} />
          <p>No session selected.</p>
          <p className="muted">Click a panel on the wall to inspect it.</p>
        </aside>
      )}
    </main>
  )
}
