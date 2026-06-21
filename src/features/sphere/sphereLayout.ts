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

// Curved video-wall grid on the front hemisphere. Index 0 is the dead-center
// cell (reserved for the focused agent); the rest wrap around it in a 3x3, with
// an outer ring for >9 sessions. lon/lat stay moderate so panels tilt with the
// sphere yet remain readable (no back-facing / mirrored cards).
const FRONT_SLOTS: Slot[] = [
  { lon: 0, lat: 0 }, // center (focused)
  { lon: 0, lat: 40 }, // top center
  { lon: -45, lat: 37 }, // top left
  { lon: 45, lat: 37 }, // top right
  { lon: -52, lat: 0 }, // mid left
  { lon: 52, lat: 0 }, // mid right
  { lon: 0, lat: -40 }, // bottom center
  { lon: -45, lat: -37 }, // bottom left
  { lon: 45, lat: -37 }, // bottom right
  { lon: -82, lat: 22 }, // outer ring →
  { lon: 82, lat: 22 },
  { lon: -82, lat: -22 },
  { lon: 82, lat: -22 },
  { lon: 0, lat: 66 },
  { lon: 0, lat: -66 },
  { lon: -88, lat: 0 },
  { lon: 88, lat: 0 }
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
  // Keep overflow on the FRONT hemisphere (alternating high/low bands) rather
  // than wrapping a full ring to the back (which would render mirrored cards).
  for (let i = 0; i < extra; i++) {
    const t = extra === 1 ? 0.5 : i / (extra - 1)
    out.push({ lon: (-85 + 170 * t) * DEG, lat: (i % 2 === 0 ? 50 : -50) * DEG })
  }
  return out
}

/** Convert a lon/lat slot to a 3D position on a sphere of the given radius. */
export function positionFor(slot: Slot, radius: number): [number, number, number] {
  const cl = Math.cos(slot.lat)
  return [
    cl * Math.sin(slot.lon) * radius,
    Math.sin(slot.lat) * radius,
    cl * Math.cos(slot.lon) * radius
  ]
}
