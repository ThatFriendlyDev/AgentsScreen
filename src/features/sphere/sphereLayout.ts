/**
 * Sphere layout math. Panels are placed on a unit sphere (lon/lat) and projected
 * to 2D with a manual rotation, so we can animate many cards by mutating their
 * transforms directly (no WebGL, no per-frame React re-render).
 */

export type SphereMode = 'front' | 'full' | 'ring'

export interface Slot {
  lon: number // radians
  lat: number // radians
}

const DEG = Math.PI / 180

// Curated front-hemisphere slots (center is reserved for the selected panel).
const FRONT_SLOTS: Slot[] = [
  { lon: 0, lat: 40 },
  { lon: -32, lat: 52 },
  { lon: 32, lat: 52 },
  { lon: -48, lat: 28 },
  { lon: 48, lat: 28 },
  { lon: -74, lat: 6 },
  { lon: 74, lat: 6 },
  { lon: -74, lat: -20 },
  { lon: 74, lat: -20 },
  { lon: 0, lat: -42 },
  { lon: -48, lat: -36 },
  { lon: 48, lat: -36 }
].map((s) => ({ lon: s.lon * DEG, lat: s.lat * DEG }))

export function slotsFor(mode: SphereMode, count: number): Slot[] {
  if (count <= 0) return []
  if (mode === 'ring') {
    return Array.from({ length: count }, (_, i) => ({ lon: (i / count) * 2 * Math.PI, lat: 0 }))
  }
  if (mode === 'full') {
    const golden = Math.PI * (3 - Math.sqrt(5))
    return Array.from({ length: count }, (_, i) => {
      const y = count === 1 ? 0 : 1 - (i / (count - 1)) * 2
      return { lon: golden * i, lat: Math.asin(Math.max(-1, Math.min(1, y))) }
    })
  }
  // front hemisphere
  if (count <= FRONT_SLOTS.length) return FRONT_SLOTS.slice(0, count)
  const out = FRONT_SLOTS.slice()
  const extra = count - FRONT_SLOTS.length
  for (let i = 0; i < extra; i++) {
    out.push({ lon: (i / extra) * 2 * Math.PI - Math.PI, lat: 0 })
  }
  return out
}

export interface Projected {
  /** Screen offset from center, in unit-sphere space (multiply by radius). */
  x: number
  y: number
  z: number
  scale: number
  opacity: number
  tiltX: number // deg
  tiltY: number // deg
}

/** Project a slot to screen space given the current rotation (radians). */
export function project(slot: Slot, rx: number, ry: number): Projected {
  const cl = Math.cos(slot.lat)
  const x = cl * Math.sin(slot.lon)
  const y = Math.sin(slot.lat)
  const z = cl * Math.cos(slot.lon)

  // yaw (around Y), then pitch (around X)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy

  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  const y2 = y * cx - z1 * sx
  const z2 = y * sx + z1 * cx
  const x2 = x1

  const scale = 0.5 + ((z2 + 1) / 2) * 0.6
  const opacity = Math.max(0.1, Math.min(1, (z2 + 0.5) / 1.05))
  return { x: x2, y: -y2, z: z2, scale, opacity, tiltY: x2 * 24, tiltX: -y2 * 14 }
}
