import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useStore } from '../../state/store'
import type { SphereNode } from '../../types/workspace'
import { fibonacciSpherePositions } from './sphereLayout'
import { SessionNode } from './SessionNode'

/**
 * The signature 3D session navigator: every session is an orb on a rotatable
 * sphere. Drag to rotate, click to focus a session in the workspace,
 * double-click to open it large. Used full-screen (sphere mode) and as a small
 * overlay (`mini`).
 */
export function SphereNavigator({ mini = false }: { mini?: boolean }): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const focusSession = useStore((s) => s.focusSession)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)

  const radius = mini ? 1.8 : 2.6
  const nodes: SphereNode[] = useMemo(() => {
    const positions = fibonacciSpherePositions(sessions.length, radius)
    return sessions.map((session, i) => ({ session, position: positions[i] ?? [0, 0, 0] }))
  }, [sessions, radius])

  return (
    <div className={`sphere-wrap ${mini ? 'mini' : ''}`}>
      <Canvas
        camera={{ position: [0, 0, mini ? 5.4 : 6.6], fov: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
      >
        <color attach="background" args={['#0a0b12']} />
        <fog attach="fog" args={['#0a0b12', 7, 16]} />
        <ambientLight intensity={0.6} />
        <pointLight position={[5, 5, 5]} intensity={45} />
        <pointLight position={[-5, -3, 2]} intensity={22} color="#7aa2f7" />

        {/* Faint wireframe shell that the orbs sit on. */}
        <mesh>
          <sphereGeometry args={[radius, 32, 32]} />
          <meshBasicMaterial color="#1b2138" wireframe transparent opacity={0.22} />
        </mesh>

        {nodes.map((n) => (
          <SessionNode
            key={n.session.id}
            node={n}
            mini={mini}
            selected={n.session.id === focusedId}
            onSelect={focusSession}
            onOpen={focusSessionLarge}
          />
        ))}

        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={!mini}
          autoRotate
          autoRotateSpeed={mini ? 0.7 : 0.45}
          rotateSpeed={0.6}
          minDistance={3}
          maxDistance={mini ? 6 : 12}
        />
      </Canvas>

      {!mini && (
        <div className="sphere-hint">drag to rotate · click to focus · double-click to enlarge</div>
      )}
      {!mini && sessions.length === 0 && (
        <div className="sphere-empty">No sessions yet — create one to populate the sphere.</div>
      )}
    </div>
  )
}
