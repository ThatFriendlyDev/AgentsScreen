import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/**
 * On selection, briefly eases the orbit camera to face the selected node (so it
 * comes to front-center), then hands control back and restores the mode's
 * resting auto-rotate state. Aborts the ease if the user grabs the controls or
 * deselects mid-flight.
 */
export function CameraRig({
  controlsRef,
  targetPos,
  radius,
  restAutoRotate,
  focusKey
}: {
  // OrbitControls instance ref (three-stdlib type is awkward to import).
  controlsRef: React.RefObject<any>
  targetPos: [number, number, number] | null
  radius: number
  /** Auto-rotate state to return to when no ease is in flight (off in front mode). */
  restAutoRotate: boolean
  /** Changes whenever the selection changes, so each selection re-arms the ease. */
  focusKey: string
}): null {
  const target = useRef<{ az: number; pol: number } | null>(null)
  const until = useRef(0)

  useEffect(() => {
    const c = controlsRef.current
    if (!c) return
    if (!targetPos) {
      // Deselect (or a mid-gesture null): cancel any in-flight ease.
      target.current = null
      until.current = 0
      c.autoRotate = restAutoRotate
      return
    }
    const [x, y, z] = targetPos
    // Clamp the eased target to the controls' active limits so the ease can
    // actually reach it (e.g. near-pole nodes vs the polar clamp).
    const az = clamp(Math.atan2(x, z), c.minAzimuthAngle ?? -Infinity, c.maxAzimuthAngle ?? Infinity)
    const pol = clamp(
      Math.acos(Math.max(-1, Math.min(1, y / radius))),
      c.minPolarAngle ?? 0,
      c.maxPolarAngle ?? Math.PI
    )
    target.current = { az, pol }
    until.current = performance.now() + 900
    c.autoRotate = false

    // If the user grabs the controls, abort the ease; restore the mode's resting
    // auto-rotate when they let go (so it can never get stuck on/off).
    const onStart = () => {
      target.current = null
    }
    const onEnd = () => {
      c.autoRotate = restAutoRotate
    }
    c.addEventListener('start', onStart)
    c.addEventListener('end', onEnd)
    return () => {
      c.removeEventListener('start', onStart)
      c.removeEventListener('end', onEnd)
    }
    // focusKey re-arms the ease even when targetPos is referentially stable
    // (front mode always targets the same center cell).
  }, [focusKey, targetPos, radius, restAutoRotate, controlsRef])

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
      c.autoRotate = restAutoRotate
    }
  })

  return null
}
