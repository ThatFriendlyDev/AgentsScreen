import { useLayoutEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Quaternion, Vector3, type Group, type Mesh, type Object3D } from 'three'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SpherePanel } from './SpherePanel'

const FORWARD = new Vector3(0, 0, 1)

/**
 * A session as a readable terminal card tilted onto the sphere surface (drei
 * <Html transform>), wrapping the front like a curved video wall. The card is
 * oriented tangent to the sphere; the front hemisphere keeps tilts moderate so
 * text stays upright and readable. Its position/orientation animate so a newly
 * selected card slides to the center cell.
 */
export function SessionNode({
  session,
  position,
  selected,
  live,
  occluder,
  distanceFactor
}: {
  session: SessionMeta
  position: [number, number, number]
  selected: boolean
  live: boolean
  occluder: React.RefObject<Mesh | null>
  distanceFactor: number
}): React.JSX.Element {
  const groupRef = useRef<Group>(null)

  const target = useMemo(
    () => new Vector3(position[0], position[1], position[2]),
    [position]
  )
  const targetQuat = useMemo(() => {
    const q = new Quaternion()
    q.setFromUnitVectors(FORWARD, target.clone().normalize() || FORWARD)
    return q
  }, [target])

  // Place at the target before first paint (no one-frame flash at the origin).
  useLayoutEffect(() => {
    const g = groupRef.current
    if (g) {
      g.position.copy(target)
      g.quaternion.copy(targetQuat)
    }
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ease toward the (possibly changed) slot each frame.
  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    g.position.lerp(target, 0.16)
    g.quaternion.slerp(targetQuat, 0.16)
  })

  return (
    <group ref={groupRef}>
      <Html
        transform
        occlude={[occluder as unknown as React.RefObject<Object3D>]}
        distanceFactor={distanceFactor}
        zIndexRange={selected ? [400, 200] : [120, 0]}
        style={{ pointerEvents: 'auto' }}
      >
        {/* onPointerDown stopPropagation keeps a panel press from starting an
            orbit drag; deselect is suppressed in SphereView's onPointerMissed. */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            useStore.getState().selectSession(session.id)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            useStore.getState().focusSessionLarge(session.id)
          }}
        >
          <SpherePanel session={session} center={selected} live={live} />
        </div>
      </Html>
    </group>
  )
}
