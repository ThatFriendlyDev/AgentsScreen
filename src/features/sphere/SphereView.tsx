import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useStore } from '../../state/store'
import { SphereScene } from './SphereScene'
import { SessionDetails } from './SessionDetails'
import { ResizeHandle } from '../../components/ResizeHandle'
import { PlusIcon } from '../../components/Icons'
import type { SphereMode } from './sphereLayout'

const SUB_MODES: [SphereMode, string][] = [
  ['front', 'Front Hemisphere'],
  ['full', 'Full Sphere'],
  ['ring', 'Orbit Ring']
]

/**
 * The Sphere view: a real WebGL (React Three Fiber) globe with readable live
 * terminal panels (drei <Html transform>) orbiting it. Drag to rotate, scroll
 * to zoom, click a panel to select (camera eases it to front), double-click to
 * open its terminal, click empty space to deselect.
 */
export function SphereView(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const deselect = useStore((s) => s.deselect)
  const openNewSession = useStore((s) => s.openNewSession)
  const detailsWidth = useStore((s) => s.detailsWidth)
  const setDetailsWidth = useStore((s) => s.setDetailsWidth)
  const [subMode, setSubMode] = useState<SphereMode>('front')

  const selected = sessions.find((s) => s.id === focusedId) ?? null
  // Right panel's left edge: width = window width − pointer x.
  const onDetailsResize = (clientX: number): void => setDetailsWidth(window.innerWidth - clientX)

  return (
    <main className="workspace sphere-view">
      <div className="sphere-area">
        <Canvas
          className="sphere-canvas"
          camera={{ position: [0, 0, 7], fov: 50 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            // Let the GPU context auto-restore instead of going permanently blank
            // if it is ever lost (e.g. heavy mode switching / GPU reset).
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
          <fog attach="fog" args={['#070a12', 9, 19]} />
          {sessions.length > 0 && <SphereScene subMode={subMode} />}
        </Canvas>

        {sessions.length === 0 && (
          <div className="sphere-empty">
            <p>No sessions yet — create one to populate the sphere.</p>
            <button className="btn btn-primary" onClick={openNewSession}>
              <PlusIcon /> <span>New session</span>
            </button>
          </div>
        )}

        <div className="sphere-hint">
          Drag to rotate • Scroll to zoom • Click a panel to select • Double-click to focus • Click
          empty space to deselect
        </div>
        <div className="sphere-modes">
          {SUB_MODES.map(([m, label]) => (
            <button
              key={m}
              className={`sphere-mode-btn ${subMode === m ? 'active' : ''}`}
              onClick={() => setSubMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {selected ? (
        <SessionDetails session={selected} width={detailsWidth} onResize={onDetailsResize} />
      ) : (
        <aside className="details-panel details-empty" style={{ width: detailsWidth }}>
          <ResizeHandle side="left" onResize={onDetailsResize} />
          <p>No session selected.</p>
          <p className="muted">Click a panel on the sphere to inspect it.</p>
        </aside>
      )}
    </main>
  )
}
