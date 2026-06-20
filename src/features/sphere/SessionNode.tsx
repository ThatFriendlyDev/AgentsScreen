import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { DoubleSide, type Mesh, type MeshStandardMaterial } from 'three'
import type { SphereNode } from '../../types/workspace'
import { STATUS_LABEL } from '../../components/StatusDot'

const STATUS_EMISSIVE: Record<string, number> = {
  running: 0.85,
  error: 0.6,
  exited: 0.35,
  stopped: 0.12
}

/** A single session represented as a glowing orb on the sphere. */
export function SessionNode({
  node,
  selected,
  mini,
  onSelect,
  onOpen
}: {
  node: SphereNode
  selected: boolean
  mini: boolean
  onSelect: (id: string) => void
  onOpen: (id: string) => void
}): React.JSX.Element {
  const meshRef = useRef<Mesh>(null)
  const [hovered, setHovered] = useState(false)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { session, position } = node
  const size = mini ? 0.14 : 0.2

  // Drive the global cursor from `hovered` so React restores it on unmount
  // (mode switch / session delete / overlay hide) — not just on pointer-out.
  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = 'pointer'
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered])

  // Clear any pending single-click timer on unmount.
  useEffect(
    () => () => {
      if (clickTimer.current) clearTimeout(clickTimer.current)
    },
    []
  )

  useFrame((state) => {
    const m = meshRef.current
    if (!m) return
    const base = STATUS_EMISSIVE[session.status] ?? 0.2
    // Running orbs pulse; others hold a steady (dimmer) glow.
    const pulse =
      session.status === 'running'
        ? base + Math.sin(state.clock.elapsedTime * 3 + position[0] * 2) * 0.3
        : base
    const mat = m.material as MeshStandardMaterial
    mat.emissiveIntensity = Math.max(0.05, pulse)
    const target = (selected ? 1.55 : 1) * (hovered ? 1.2 : 1)
    m.scale.x += (target - m.scale.x) * 0.2
    m.scale.y = m.scale.z = m.scale.x
  })

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          e.stopPropagation()
          // Defer the single-click so a double-click can cancel it (avoids the
          // select→open / grid-flash double fire).
          if (clickTimer.current) clearTimeout(clickTimer.current)
          clickTimer.current = setTimeout(() => {
            clickTimer.current = null
            onSelect(session.id)
          }, 220)
        }}
        onDoubleClick={(e) => {
          e.stopPropagation()
          if (clickTimer.current) {
            clearTimeout(clickTimer.current)
            clickTimer.current = null
          }
          onOpen(session.id)
        }}
      >
        <sphereGeometry args={[size, 24, 24]} />
        <meshStandardMaterial
          color={session.color}
          emissive={session.color}
          emissiveIntensity={0.4}
          roughness={0.3}
          metalness={0.4}
        />
      </mesh>

      {selected && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 1.8, size * 2.1, 48]} />
          <meshBasicMaterial color={session.color} transparent opacity={0.85} side={DoubleSide} />
        </mesh>
      )}

      {(hovered || (selected && !mini)) && (
        <Html
          position={[0, size * 2.1, 0]}
          center
          distanceFactor={mini ? 4 : 7}
          zIndexRange={[50, 0]}
          style={{ pointerEvents: 'none' }}
        >
          {hovered ? (
            <div className="node-card">
              <div className="node-card-name">
                <span className={`status-dot status-${session.status}`} />
                {session.name}
              </div>
              <div className="node-card-cmd">{session.command}</div>
              <div className="node-card-meta">
                {STATUS_LABEL[session.status]} · {session.cwd}
              </div>
            </div>
          ) : (
            <div className="node-chip">{session.name}</div>
          )}
        </Html>
      )}
    </group>
  )
}
