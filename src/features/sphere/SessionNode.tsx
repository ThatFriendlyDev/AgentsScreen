import { useMemo } from 'react'
import { Html } from '@react-three/drei'
import { Quaternion, Vector3 } from 'three'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SpherePanel } from './SpherePanel'

/** A session as a readable DOM panel placed in 3D on the sphere surface. */
export function SessionNode({
  session,
  position,
  selected
}: {
  session: SessionMeta
  position: [number, number, number]
  selected: boolean
}): React.JSX.Element {
  const selectSession = useStore((s) => s.selectSession)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)

  // Orient the panel tangent to the sphere (facing outward from the center).
  const quaternion = useMemo(() => {
    const q = new Quaternion()
    q.setFromUnitVectors(
      new Vector3(0, 0, 1),
      new Vector3(position[0], position[1], position[2]).normalize()
    )
    return q
  }, [position])

  return (
    <group position={position} quaternion={quaternion}>
      <Html
        transform
        center
        occlude="blending"
        distanceFactor={selected ? 6.5 : 8.5}
        zIndexRange={selected ? [200, 120] : [100, 0]}
        style={{ pointerEvents: 'auto' }}
      >
        {/* stopPropagation so panel clicks select (and don't hit the canvas =
            deselect). */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            selectSession(session.id)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            focusSessionLarge(session.id)
          }}
        >
          <SpherePanel session={session} center={selected} />
        </div>
      </Html>
    </group>
  )
}
