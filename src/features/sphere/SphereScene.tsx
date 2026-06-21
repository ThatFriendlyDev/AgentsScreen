import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Vector3, type Mesh } from 'three'
import { useStore } from '../../state/store'
import { SessionNode } from './SessionNode'
import { CameraRig } from './CameraRig'
import { positionFor, slotsFor, type SphereMode } from './sphereLayout'

const RADIUS = 2.5

/** In-canvas content: the glowing globe, the session panels, controls, rig. */
export function SphereScene({ subMode }: { subMode: SphereMode }): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const coreRef = useRef<Mesh>(null)
  const controlsRef = useRef<any>(null)

  // Positions depend only on sub-mode + count, so memoizing keeps array identity
  // stable across focus/status re-renders (and so node quaternions stay memoized).
  const positions = useMemo(
    () => slotsFor(subMode, sessions.length).map((slot) => positionFor(slot, RADIUS)),
    [subMode, sessions.length]
  )
  const nodes = sessions.map((s, i) => ({
    session: s,
    position: positions[i] ?? ([0, 0, 0] as [number, number, number])
  }))
  const selectedPos = nodes.find((n) => n.session.id === focusedId)?.position ?? null

  // Render live previews only for camera-facing panels (recomputed ~2.5×/s) so
  // back/occluded panels don't run previews — keeps it smooth with many sessions.
  const [liveIds, setLiveIds] = useState<Set<string>>(() => new Set())
  const accum = useRef(0)
  const dir = useRef(new Vector3())
  useFrame((state, delta) => {
    accum.current += delta
    if (accum.current < 0.4) return
    accum.current = 0
    state.camera.getWorldDirection(dir.current)
    const next = new Set<string>()
    for (const n of nodes) {
      const [px, py, pz] = n.position
      const len = Math.hypot(px, py, pz) || 1
      const facing =
        -((px / len) * dir.current.x + (py / len) * dir.current.y + (pz / len) * dir.current.z)
      if (facing > -0.1) next.add(n.session.id)
    }
    setLiveIds((prev) => {
      if (prev.size === next.size) {
        let same = true
        for (const id of next) if (!prev.has(id)) { same = false; break }
        if (same) return prev
      }
      return next
    })
  })

  const ringMode = subMode === 'ring'

  return (
    <>
      <ambientLight intensity={0.55} />
      <pointLight position={[5, 5, 8]} intensity={70} color="#a9c6ff" />
      <pointLight position={[-6, -3, 2]} intensity={28} color="#7aa2f7" />

      {/* Dark core for depth + blending occlusion of back panels. */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[RADIUS - 0.22, 48, 48]} />
        <meshStandardMaterial color="#070b16" roughness={1} metalness={0} />
      </mesh>
      {/* Glowing wireframe shells. */}
      <mesh>
        <icosahedronGeometry args={[RADIUS, 5]} />
        <meshBasicMaterial color="#2f6bd6" wireframe transparent opacity={0.13} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[RADIUS + 0.4, 1]} />
        <meshBasicMaterial color="#3a7bff" wireframe transparent opacity={0.05} />
      </mesh>

      {nodes.map((n) => (
        <SessionNode
          key={n.session.id}
          session={n.session}
          position={n.position}
          selected={n.session.id === focusedId}
          live={liveIds.has(n.session.id) || n.session.id === focusedId}
          occluder={coreRef}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        autoRotate
        autoRotateSpeed={0.5}
        rotateSpeed={0.7}
        minDistance={4}
        maxDistance={11}
        minPolarAngle={ringMode ? Math.PI / 2 - 0.25 : 0.35}
        maxPolarAngle={ringMode ? Math.PI / 2 + 0.25 : Math.PI - 0.35}
      />
      <CameraRig controlsRef={controlsRef} targetPos={selectedPos} radius={RADIUS} />
    </>
  )
}
