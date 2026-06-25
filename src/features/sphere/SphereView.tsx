import { Canvas } from '@react-three/fiber'
import { useStore } from '../../state/store'
import { SphereScene } from './SphereScene'
import { SessionDetails } from './SessionDetails'
import { SphereTerminalOverlay } from './SphereTerminalOverlay'
import { ResizeHandle } from '../../components/ResizeHandle'
import { PlusIcon } from '../../components/Icons'

/** Top-left status legend (matches the node glow colors). */
function Legend(): React.JSX.Element {
  const items: Array<[string, string]> = [
    ['#34d399', 'Running'],
    ['#fbbf24', 'Starting'],
    ['#fb7185', 'Error'],
    ['#8b97b3', 'Stopped']
  ]
  return (
    <div className="sphere-legend">
      {items.map(([color, label]) => (
        <span key={label} className="sphere-legend-item">
          <span className="sphere-legend-dot" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
          {label}
        </span>
      ))}
    </div>
  )
}

/**
 * The Sphere view: a wireframe globe (React Three Fiber) where each session is a
 * glowing node on a fibonacci-distributed sphere surface. Drag to rotate, scroll
 * to zoom, click a node to select (it animates to the centre), double-click to
 * focus, click empty space (or the overlay ✕) to deselect.
 *
 * Selecting a node opens a terminal overlay across the lower ~43% of the view and
 * the right-hand inspector (SessionDetails, unchanged Phase-6 panel).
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
            camera={{ position: [0, 0, 5.8], fov: 50 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              // Let the GPU context auto-restore instead of going permanently
              // blank if it is ever lost (heavy view switching / GPU reset).
              gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault())
            }}
            onPointerMissed={() => deselect()}
          >
            <color attach="background" args={['#070a12']} />
            {sessions.length > 0 && <SphereScene />}
          </Canvas>

          {sessions.length === 0 && (
            <div className="sphere-empty">
              <p>No sessions to visualize.</p>
              <button className="btn btn-primary" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            </div>
          )}

          {sessions.length > 0 && <Legend />}

          <div className="sphere-hint">
            Drag to rotate • Scroll to zoom • Click to select • Double-click to focus
          </div>

          {selected && <SphereTerminalOverlay session={selected} />}
        </div>
      </div>

      {selected ? (
        <SessionDetails session={selected} width={detailsWidth} onResize={onDetailsResize} />
      ) : (
        <aside className="details-panel details-empty" style={{ width: detailsWidth }}>
          <ResizeHandle side="left" onResize={onDetailsResize} />
          <p>No session selected.</p>
          <p className="muted">Click a node on the globe to inspect it.</p>
        </aside>
      )}
    </main>
  )
}
