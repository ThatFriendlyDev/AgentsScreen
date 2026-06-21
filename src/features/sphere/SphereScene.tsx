import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Vector3, type Mesh } from 'three'
import { useStore } from '../../state/store'
import { SessionNode } from './SessionNode'
import { CameraRig } from './CameraRig'
import { slotsFor, type SphereMode } from './sphereLayout'

const RADIUS = 2.5
// Tuned so transform-mode cards form a dense, readable curved grid (see capture).
const DISTANCE_FACTOR = 2.9
// Ellipsoid (oval) shape: wider than tall. Cards sit on this surface; the cards
// themselves stay rectangular (only positions/orientations use the ellipsoid).
const EX = 1.32
const EY = 0.82
const EZ = 1.0
type Vec3 = [number, number, number]

/** In-canvas content: the glowing globe, the curved grid of panels, controls. */
export function SphereScene({ subMode }: { subMode: SphereMode }): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const coreRef = useRef<Mesh>(null)
  const controlsRef = useRef<any>(null)

  // In the front grid, the focused session takes the dead-center cell. Swap it
  // with the current center occupant (only those two cards move, not a cascade).
  const ordered = useMemo(() => {
    if (subMode !== 'front' || !focusedId) return sessions
    const idx = sessions.findIndex((s) => s.id === focusedId)
    if (idx <= 0) return sessions
    const copy = sessions.slice()
    const tmp = copy[0]
    copy[0] = copy[idx]
    copy[idx] = tmp
    return copy
  }, [sessions, focusedId, subMode])

  // Place each slot on the ellipsoid surface, with its true outward normal.
  const layout = useMemo<{ position: Vec3; normal: Vec3 }[]>(
    () =>
      slotsFor(subMode, ordered.length).map((slot) => {
        const cl = Math.cos(slot.lat)
        const u = cl * Math.sin(slot.lon)
        const v = Math.sin(slot.lat)
        const w = cl * Math.cos(slot.lon)
        return {
          position: [EX * RADIUS * u, EY * RADIUS * v, EZ * RADIUS * w],
          normal: [u / EX, v / EY, w / EZ] // gradient of the ellipsoid (outward)
        }
      }),
    [subMode, ordered.length]
  )
  const nodes = ordered.map((s, i) => ({
    session: s,
    position: layout[i]?.position ?? ([0, 0, EZ * RADIUS] as Vec3),
    normal: layout[i]?.normal ?? ([0, 0, 1] as Vec3)
  }))
  const selectedPos = nodes.find((n) => n.session.id === focusedId)?.position ?? null

  // Live previews only for camera-facing panels (recomputed ~2.5×/s).
  const [liveIds, setLiveIds] = useState<Set<string>>(() => new Set())
  const accum = useRef(0)
  const dir = useRef(new Vector3())
  useFrame((state, delta) => {
    accum.current += delta
    if (accum.current < 0.4) return
    accum.current = 0
    state.camera.getWorldDirection(dir.current)
    setLiveIds((prev) => {
      const next = new Set<string>()
      for (const n of nodes) {
        const [px, py, pz] = n.position
        const len = Math.hypot(px, py, pz) || 1
        const facing =
          -((px / len) * dir.current.x + (py / len) * dir.current.y + (pz / len) * dir.current.z)
        // Hysteresis so boundary cards don't flicker during camera damping.
        const wasLive = prev.has(n.session.id)
        if (facing > -0.05 || (wasLive && facing > -0.2)) next.add(n.session.id)
      }
      if (prev.size === next.size) {
        let same = true
        for (const id of next) if (!prev.has(id)) { same = false; break }
        if (same) return prev
      }
      return next
    })
  })

  const ringMode = subMode === 'ring'
  const frontMode = subMode === 'front'

  return (
    <>
      <ambientLight intensity={0.55} />
      <pointLight position={[5, 5, 8]} intensity={70} color="#a9c6ff" />
      <pointLight position={[-6, -3, 2]} intensity={28} color="#7aa2f7" />

      {/* Globe scaled into an ellipsoid (cards sit on this surface). */}
      <group scale={[EX, EY, EZ]}>
        {/* Dark core for depth + occlusion of back panels (full/ring modes). */}
        <mesh ref={coreRef}>
          <sphereGeometry args={[RADIUS - 0.22, 48, 48]} />
          <meshStandardMaterial color="#070b16" roughness={1} metalness={0} />
        </mesh>
        {/* Glowing wireframe shells — subtle so the cards stay the focus. */}
        <mesh>
          <icosahedronGeometry args={[RADIUS, 3]} />
          <meshBasicMaterial color="#2f6bd6" wireframe transparent opacity={0.08} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[RADIUS + 0.05, 24]} />
          <meshBasicMaterial color="#3a7bff" wireframe transparent opacity={0.04} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[RADIUS + 0.45, 1]} />
          <meshBasicMaterial color="#3a7bff" wireframe transparent opacity={0.05} />
        </mesh>
      </group>

      {nodes.map((n) => (
        <SessionNode
          key={n.session.id}
          session={n.session}
          position={n.position}
          normal={n.normal}
          selected={n.session.id === focusedId}
          live={liveIds.has(n.session.id) || n.session.id === focusedId}
          occluder={coreRef}
          occludeCore={!frontMode}
          distanceFactor={DISTANCE_FACTOR}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        autoRotate={!frontMode}
        autoRotateSpeed={0.4}
        rotateSpeed={0.6}
        minDistance={4}
        maxDistance={11}
        minAzimuthAngle={frontMode ? -0.6 : -Infinity}
        maxAzimuthAngle={frontMode ? 0.6 : Infinity}
        minPolarAngle={ringMode ? Math.PI / 2 - 0.25 : frontMode ? Math.PI / 2 - 0.5 : 0.35}
        maxPolarAngle={ringMode ? Math.PI / 2 + 0.25 : frontMode ? Math.PI / 2 + 0.5 : Math.PI - 0.35}
      />
      <CameraRig
        controlsRef={controlsRef}
        targetPos={selectedPos}
        radius={RADIUS}
        restAutoRotate={!frontMode}
        focusKey={focusedId ?? ''}
      />
    </>
  )
}
