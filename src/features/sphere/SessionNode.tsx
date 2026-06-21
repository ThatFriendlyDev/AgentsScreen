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
  normal,
  selected,
  live,
  occluder,
  occludeCore,
  distanceFactor
}: {
  session: SessionMeta
  position: [number, number, number]
  /** Outward surface normal at this slot (ellipsoid gradient) for the tilt. */
  normal: [number, number, number]
  selected: boolean
  live: boolean
  occluder: React.RefObject<Mesh | null>
  /** Occlude against the globe core (full/ring modes); off for the front grid. */
  occludeCore: boolean
  distanceFactor: number
}): React.JSX.Element {
  const groupRef = useRef<Group>(null)

  const target = useMemo(
    () => new Vector3(position[0], position[1], position[2]),
    [position]
  )
  const targetQuat = useMemo(() => {
    const dir = new Vector3(normal[0], normal[1], normal[2])
    const len = dir.length()
    if (len > 1e-6) dir.divideScalar(len)
    else dir.set(0, 0, 1) // degenerate normal → face camera (no NaN)
    return new Quaternion().setFromUnitVectors(FORWARD, dir)
  }, [normal])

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

  // Ease toward the (possibly changed) slot each frame; skip work once settled.
  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    if (g.position.distanceToSquared(target) > 1e-6 || g.quaternion.angleTo(targetQuat) > 1e-4) {
      g.position.lerp(target, 0.16)
      g.quaternion.slerp(targetQuat, 0.16)
    } else if (!g.position.equals(target)) {
      g.position.copy(target)
      g.quaternion.copy(targetQuat)
    }
  })

  return (
    <group ref={groupRef}>
      <Html
        transform
        occlude={occludeCore ? [occluder as unknown as React.RefObject<Object3D>] : undefined}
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
