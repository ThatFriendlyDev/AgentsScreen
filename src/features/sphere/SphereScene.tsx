import { useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import type { Mesh } from 'three'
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

  const slots = slotsFor(subMode, sessions.length)
  const nodes = sessions.map((s, i) => ({
    session: s,
    position: positionFor(slots[i] ?? { lon: 0, lat: 0 }, RADIUS)
  }))
  const selectedPos = nodes.find((n) => n.session.id === focusedId)?.position ?? null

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
