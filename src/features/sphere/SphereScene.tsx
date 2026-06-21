import { useMemo, useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useStore } from '../../state/store'
import { SessionNode } from './SessionNode'
import { CameraRig } from './CameraRig'
import { wallLayout, type Vec3 } from './sphereLayout'

const DISTANCE_FACTOR = 2.9

/** In-canvas content: the curved wall of session panels + camera controls. */
export function SphereScene(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const controlsRef = useRef<any>(null)

  // The focused session takes the center cell (swap with the current center
  // occupant — only those two cards move, not a cascade).
  const ordered = useMemo(() => {
    if (!focusedId) return sessions
    const idx = sessions.findIndex((s) => s.id === focusedId)
    if (idx <= 0) return sessions
    const copy = sessions.slice()
    const t = copy[0]
    copy[0] = copy[idx]
    copy[idx] = t
    return copy
  }, [sessions, focusedId])

  const layout = useMemo(() => wallLayout(ordered.length), [ordered.length])
  const nodes = ordered.map((s, i) => ({
    session: s,
    position: layout[i]?.position ?? ([0, 0, 0] as Vec3),
    normal: layout[i]?.normal ?? ([0, 0, 1] as Vec3)
  }))
  const selectedPos = nodes.find((n) => n.session.id === focusedId)?.position ?? null

  return (
    <>
      <ambientLight intensity={0.7} />
      <pointLight position={[0, 2, 9]} intensity={45} color="#a9c6ff" />

      {nodes.map((n) => (
        <SessionNode
          key={n.session.id}
          session={n.session}
          position={n.position}
          normal={n.normal}
          selected={n.session.id === focusedId}
          distanceFactor={n.session.id === focusedId ? DISTANCE_FACTOR * 1.28 : DISTANCE_FACTOR}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.5}
        minDistance={4.5}
        maxDistance={10}
        minAzimuthAngle={-0.55}
        maxAzimuthAngle={0.55}
        minPolarAngle={Math.PI / 2 - 0.34}
        maxPolarAngle={Math.PI / 2 + 0.34}
      />
      <CameraRig
        controlsRef={controlsRef}
        targetPos={selectedPos}
        radius={3.3}
        restAutoRotate={false}
        focusKey={focusedId ?? ''}
      />
    </>
  )
}
