import { Html } from '@react-three/drei'
import type { Mesh, Object3D } from 'three'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { SpherePanel } from './SpherePanel'

/**
 * A session as a readable, camera-facing DOM card anchored at its 3D point on
 * the sphere. Billboarded (no `transform`) so text is always upright and never
 * mirrored; the globe core occludes panels on the far side.
 */
export function SessionNode({
  session,
  position,
  selected,
  live,
  occluder
}: {
  session: SessionMeta
  position: [number, number, number]
  selected: boolean
  /** Whether this panel faces the camera (drives live preview rendering). */
  live: boolean
  occluder: React.RefObject<Mesh | null>
}): React.JSX.Element {
  return (
    <group position={position}>
      <Html
        center
        occlude={[occluder as unknown as React.RefObject<Object3D>]}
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
