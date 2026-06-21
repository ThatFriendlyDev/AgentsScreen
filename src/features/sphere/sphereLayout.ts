/**
 * Curved command-center wall layout. Panels sit on a shallow arc with explicit
 * per-panel position, Y-rotation (angled toward the center) and scale, giving a
 * strong visual hierarchy: a large selected center panel, medium neighbours, and
 * smaller angled outer panels — a cockpit/command-center wall, not a flat grid.
 */

export type Vec3 = [number, number, number]

export interface WallNode {
  position: Vec3
  rotationY: number
  scale: number
}

/**
 * Cells ordered by centrality (index 0 = selected center). Coordinates form a
 * symmetric 3-row arc: middle row flanks the big center, then top/bottom-center,
 * then the four corners, then outer columns for overflow.
 */
const SLOTS: WallNode[] = [
  { position: [0, 0, 0], rotationY: 0, scale: 1.5 }, // 0 selected center
  { position: [-4.4, 0, -0.8], rotationY: 0.24, scale: 1.0 }, // 1 middle-left
  { position: [4.4, 0, -0.8], rotationY: -0.24, scale: 1.0 }, // 2 middle-right
  { position: [0, 2.85, -1.4], rotationY: 0, scale: 0.9 }, // 3 top-center
  { position: [0, -2.85, -1.4], rotationY: 0, scale: 0.9 }, // 4 bottom-center
  { position: [-4.4, 2.7, -1.6], rotationY: 0.3, scale: 0.82 }, // 5 top-left
  { position: [4.4, 2.7, -1.6], rotationY: -0.3, scale: 0.82 }, // 6 top-right
  { position: [-4.4, -2.7, -1.6], rotationY: 0.3, scale: 0.82 }, // 7 bottom-left
  { position: [4.4, -2.7, -1.6], rotationY: -0.3, scale: 0.82 }, // 8 bottom-right
  // outer columns (10–15 sessions)
  { position: [-7.2, 0, -2.4], rotationY: 0.46, scale: 0.72 },
  { position: [7.2, 0, -2.4], rotationY: -0.46, scale: 0.72 },
  { position: [-7.3, 2.7, -2.7], rotationY: 0.5, scale: 0.66 },
  { position: [7.3, 2.7, -2.7], rotationY: -0.5, scale: 0.66 },
  { position: [-7.3, -2.7, -2.7], rotationY: 0.5, scale: 0.66 },
  { position: [7.3, -2.7, -2.7], rotationY: -0.5, scale: 0.66 }
]

/** Lay out `count` panels on the curved wall (index 0 = center / focused). */
export function wallLayout(count: number): WallNode[] {
  if (count <= 0) return []
  if (count === 1) return [{ position: [0, 0, 0], rotationY: 0, scale: 1.55 }]
  if (count === 2)
    return [
      { position: [-3.0, 0, -0.4], rotationY: 0.14, scale: 1.2 },
      { position: [3.0, 0, -0.4], rotationY: -0.14, scale: 1.2 }
    ]
  const out: WallNode[] = []
  for (let i = 0; i < count; i++) {
    const slot = SLOTS[i]
    if (slot) {
      out.push(slot)
    } else {
      // Overflow (>15): keep widening the outer columns, cycling rows.
      const k = i - SLOTS.length
      const side = k % 2 === 0 ? -1 : 1
      const x = side * (10 + Math.floor(k / 2) * 2)
      const row = k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : -1
      out.push({ position: [x, row * 2.3, -3.6], rotationY: -side * 0.52, scale: 0.62 })
    }
  }
  return out
}
