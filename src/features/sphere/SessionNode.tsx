import { useEffect, useRef, useState } from 'react'
import { Billboard, Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  DoubleSide,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Sprite,
  type Texture
} from 'three'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { STATUS_COLOR, SPHERE_ACCENT, type Vec3 } from './sphereLayout'

/**
 * One session as a glowing node on the fibonacci globe. Emits an additive glow
 * in its status color; the core mesh handles selection (single-click) / focus
 * (double-click). When selected, the node lerps to the sphere centre and gains a
 * brighter glow, a rotating teal ring (Billboard), and a name label.
 */
export function SessionNode({
  session,
  home,
  selected,
  glowTexture
}: {
  session: SessionMeta
  home: Vec3
  selected: boolean
  glowTexture: Texture
}): React.JSX.Element {
  const grp = useRef<Group>(null)
  const core = useRef<Mesh>(null)
  const glow = useRef<Sprite>(null)
  const ring = useRef<Mesh>(null)
  const [hover, setHover] = useState(false)

  const color = STATUS_COLOR[session.status] ?? STATUS_COLOR.stopped
  const live = session.status === 'running'
  const seed = (session.id.charCodeAt(0) || 1) + (session.id.charCodeAt(1) || 0)

  // Place at the home position before first paint (no flash at the origin).
  useEffect(() => {
    if (grp.current) grp.current.position.set(home[0], home[1], home[2])
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((st, dt) => {
    const g = grp.current
    if (!g) return
    // Frame-rate independent ease toward target (centre when selected, else home).
    const k = 1 - Math.pow(0.0026, Math.min(dt, 0.05))
    const tx = selected ? 0 : home[0]
    const ty = selected ? 0 : home[1]
    const tz = selected ? 0 : home[2]
    g.position.x += (tx - g.position.x) * k
    g.position.y += (ty - g.position.y) * k
    g.position.z += (tz - g.position.z) * k

    const pul = live ? Math.sin(st.clock.elapsedTime * 3 + seed) : 0

    if (core.current) {
      const tcs = selected ? 1.85 : hover ? 1.3 : 1
      const cs = core.current.scale.x + (tcs - core.current.scale.x) * k
      core.current.scale.setScalar(cs)
      const mat = core.current.material as MeshStandardMaterial
      if (mat) mat.emissiveIntensity = selected ? 1.7 : live ? 0.75 + pul * 0.25 : 0.5
    }
    if (glow.current) {
      const tgs = (selected ? 1.95 : hover ? 1.05 : 0.78) + (live ? pul * 0.12 : 0)
      const gs = glow.current.scale.x + (tgs - glow.current.scale.x) * k
      glow.current.scale.setScalar(gs)
    }
    if (ring.current) ring.current.rotation.z += dt * 0.8
  })

  const onClick = (e: { stopPropagation: () => void }): void => {
    e.stopPropagation()
    if (selected) useStore.getState().deselect()
    else useStore.getState().selectSession(session.id)
  }
  const onDoubleClick = (e: { stopPropagation: () => void }): void => {
    e.stopPropagation()
    useStore.getState().focusSessionLarge(session.id)
  }

  return (
    <group ref={grp}>
      {/* additive status glow */}
      <sprite ref={glow} scale={[0.8, 0.8, 0.8]}>
        <spriteMaterial
          map={glowTexture}
          color={color}
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </sprite>

      {/* clickable core */}
      <mesh
        ref={core}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = 'auto'
        }}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
      >
        <sphereGeometry args={[0.13, 28, 28]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.5}
          roughness={0.3}
          metalness={0.1}
        />
      </mesh>

      {/* selection ring (faces camera) */}
      {selected && (
        <Billboard>
          <mesh ref={ring}>
            <ringGeometry args={[0.34, 0.4, 64]} />
            <meshBasicMaterial
              color={SPHERE_ACCENT}
              transparent
              opacity={0.92}
              side={DoubleSide}
            />
          </mesh>
        </Billboard>
      )}

      {/* name label on hover / selection */}
      {(hover || selected) && (
        <Html
          center
          distanceFactor={selected ? 9 : 8}
          position={[0, selected ? 0.52 : 0.4, 0]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
          zIndexRange={[20, 0]}
        >
          <div className={`sphere-node-chip ${selected ? 'selected' : ''}`}>
            <span className="sphere-node-pip" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
            <span className="sphere-node-name">{session.name}</span>
          </div>
        </Html>
      )}
    </group>
  )
}
