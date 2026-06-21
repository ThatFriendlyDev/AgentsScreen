import { useLayoutEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3, type Group } from 'three'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SpherePanel } from './SpherePanel'

/**
 * A session as a readable terminal card on the curved command-center wall (drei
 * <Html transform>). Driven by an explicit position / Y-rotation / scale so the
 * selected center panel is large and neighbours are medium / smaller-angled.
 * Animates so a newly selected card slides + grows to the center cell.
 */
export function SessionNode({
  session,
  position,
  rotationY,
  scale,
  selected,
  distanceFactor
}: {
  session: SessionMeta
  position: [number, number, number]
  rotationY: number
  scale: number
  selected: boolean
  distanceFactor: number
}): React.JSX.Element {
  const groupRef = useRef<Group>(null)
  const target = useMemo(
    () => new Vector3(position[0], position[1], position[2]),
    [position]
  )

  // Place at the target before first paint (no one-frame flash at the origin).
  useLayoutEffect(() => {
    const g = groupRef.current
    if (g) {
      g.position.copy(target)
      g.rotation.y = rotationY
      g.scale.setScalar(scale)
    }
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Ease toward the (possibly changed) slot each frame.
  useFrame(() => {
    const g = groupRef.current
    if (!g) return
    g.position.lerp(target, 0.18)
    g.rotation.y = MathUtils.lerp(g.rotation.y, rotationY, 0.18)
    g.scale.setScalar(MathUtils.lerp(g.scale.x, scale, 0.18))
  })

  return (
    <group ref={groupRef}>
      <Html
        transform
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
          <SpherePanel session={session} center={selected} />
        </div>
      </Html>
    </group>
  )
}
