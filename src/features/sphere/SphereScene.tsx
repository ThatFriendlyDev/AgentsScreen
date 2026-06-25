import { useMemo } from 'react'
import { OrbitControls } from '@react-three/drei'
import { BackSide, BufferAttribute, BufferGeometry } from 'three'
import { useStore } from '../../state/store'
import { SessionNode } from './SessionNode'
import { fibonacciSphere, makeGlowTexture, GLOBE_RADIUS, SPHERE_ACCENT } from './sphereLayout'

/** A faint starfield in the background. */
function Stars(): React.JSX.Element {
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    const n = 700
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const rr = 22 + Math.random() * 34
      const th = Math.random() * Math.PI * 2
      const ph = Math.acos(2 * Math.random() - 1)
      arr[i * 3] = rr * Math.sin(ph) * Math.cos(th)
      arr[i * 3 + 1] = rr * Math.cos(ph)
      arr[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th)
    }
    g.setAttribute('position', new BufferAttribute(arr, 3))
    return g
  }, [])
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.07} color="#7fd9e6" transparent opacity={0.4} sizeAttenuation />
    </points>
  )
}

/** The wireframe globe + inner shading + faint outer halo. */
function Globe(): React.JSX.Element {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 36, 24]} />
        <meshBasicMaterial color={SPHERE_ACCENT} wireframe transparent opacity={0.1} />
      </mesh>
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS - 0.05, 48, 32]} />
        <meshPhongMaterial color="#0a1a22" transparent opacity={0.4} side={BackSide} />
      </mesh>
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS + 0.45, 32, 24]} />
        <meshBasicMaterial color={SPHERE_ACCENT} transparent opacity={0.03} side={BackSide} />
      </mesh>
    </group>
  )
}

/** In-canvas content: lights, starfield, globe, session nodes, orbit controls. */
export function SphereScene(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const glowTexture = useMemo(makeGlowTexture, [])
  const positions = useMemo(
    () => fibonacciSphere(Math.max(sessions.length, 1), GLOBE_RADIUS),
    [sessions.length]
  )

  return (
    <>
      <ambientLight intensity={0.75} />
      <pointLight position={[6, 7, 8]} intensity={0.7} color="#d6f3ff" />
      <pointLight position={[-7, -5, -6]} intensity={0.35} color={SPHERE_ACCENT} />
      <Stars />
      <Globe />
      {sessions.map((s, i) => (
        <SessionNode
          key={s.id}
          session={s}
          home={positions[i] ?? [0, 0, 0]}
          selected={s.id === focusedId}
          glowTexture={glowTexture}
        />
      ))}
      <OrbitControls
        makeDefault
        enablePan={false}
        autoRotate
        autoRotateSpeed={0.45}
        enableZoom
        minDistance={3.2}
        maxDistance={9}
        rotateSpeed={0.6}
        enableDamping
        dampingFactor={0.08}
        target={[0, -0.6, 0]}
      />
    </>
  )
}
