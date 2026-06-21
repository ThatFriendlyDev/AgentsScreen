import { useMemo, useRef } from 'react'
import { OrbitControls, Line } from '@react-three/drei'
import { AdditiveBlending, CanvasTexture, type Texture } from 'three'
import { useStore } from '../../state/store'
import { SessionNode } from './SessionNode'
import { CameraRig } from './CameraRig'
import { wallLayout, type Vec3 } from './sphereLayout'

const DISTANCE_FACTOR = 5

/** Soft radial glow texture for the depth glow behind the selected panel. */
function makeGlow(): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(95,150,255,0.5)')
  g.addColorStop(0.45, 'rgba(70,120,235,0.16)')
  g.addColorStop(1, 'rgba(70,120,235,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

/** A faint horizontal arc curve behind the wall (cockpit grid line). */
function arc(y: number, r: number, behindZ: number, half: number, segs = 56): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i <= segs; i++) {
    const t = -half + 2 * half * (i / segs)
    pts.push([r * Math.sin(t), y, r * Math.cos(t) - (r + behindZ)])
  }
  return pts
}

/** In-canvas content: the curved command-center wall + backdrop + controls. */
export function SphereScene(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const controlsRef = useRef<any>(null)
  const glow = useMemo(makeGlow, [])
  const arcs = useMemo(
    () => [arc(0, 9, 4, 0.98), arc(2.8, 9.4, 4.4, 0.92), arc(-2.8, 9.4, 4.4, 0.92)],
    []
  )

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
    slot: layout[i] ?? { position: [0, 0, 0] as Vec3, rotationY: 0, scale: 1 }
  }))
  const selectedPos: Vec3 | null = focusedId ? [0, 0, 0] : null

  return (
    <>
      <ambientLight intensity={0.78} />
      <pointLight position={[0, 1, 9]} intensity={38} color="#a9c6ff" />

      {/* Faint curved grid behind the wall. */}
      {arcs.map((pts, i) => (
        <Line key={i} points={pts} color="#3a6fd0" transparent opacity={0.2} lineWidth={1.2} />
      ))}
      {/* Depth glow behind the selected center panel. */}
      <sprite position={[0, 0, -1.6]} scale={[10, 10, 1]}>
        <spriteMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} />
      </sprite>

      {nodes.map((n) => (
        <SessionNode
          key={n.session.id}
          session={n.session}
          position={n.slot.position}
          rotationY={n.slot.rotationY}
          scale={n.slot.scale}
          selected={n.session.id === focusedId}
          distanceFactor={DISTANCE_FACTOR}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.45}
        minDistance={12}
        maxDistance={22}
        minAzimuthAngle={-0.5}
        maxAzimuthAngle={0.5}
        minPolarAngle={Math.PI / 2 - 0.26}
        maxPolarAngle={Math.PI / 2 + 0.26}
      />
      <CameraRig
        controlsRef={controlsRef}
        targetPos={selectedPos}
        radius={1}
        restAutoRotate={false}
        focusKey={focusedId ?? ''}
      />
    </>
  )
}
