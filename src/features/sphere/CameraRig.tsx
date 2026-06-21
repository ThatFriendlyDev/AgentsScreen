import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

/**
 * On selection, briefly eases the orbit camera to face the selected node (so it
 * comes to front-center), then hands control back and re-enables auto-rotate.
 */
export function CameraRig({
  controlsRef,
  targetPos,
  radius
}: {
  // OrbitControls instance ref (three-stdlib type is awkward to import).
  controlsRef: React.RefObject<any>
  targetPos: [number, number, number] | null
  radius: number
}): null {
  const target = useRef<{ az: number; pol: number } | null>(null)
  const until = useRef(0)

  useEffect(() => {
    const c = controlsRef.current
    if (!targetPos || !c) return
    const [x, y, z] = targetPos
    target.current = {
      az: Math.atan2(x, z),
      pol: Math.acos(Math.max(-1, Math.min(1, y / radius)))
    }
    until.current = performance.now() + 900
    c.autoRotate = false
  }, [targetPos, radius, controlsRef])

  useFrame(() => {
    const c = controlsRef.current
    if (!c) return
    const t = target.current
    if (t && performance.now() < until.current) {
      const az = c.getAzimuthalAngle()
      const pol = c.getPolarAngle()
      let daz = t.az - az
      daz = Math.atan2(Math.sin(daz), Math.cos(daz)) // shortest path
      c.setAzimuthalAngle(az + daz * 0.14)
      c.setPolarAngle(pol + (t.pol - pol) * 0.14)
      c.update()
    } else if (t) {
      target.current = null
      c.autoRotate = true
    }
  })

  return null
}
