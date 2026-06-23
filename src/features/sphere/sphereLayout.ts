/**
 * Curved command-center wall layout. Panels sit FLUSH on a shallow CONCAVE
 * cylinder (a cockpit wall that wraps toward the viewer), so each panel both
 * conforms to the surface and faces the camera — readable, with a strong
 * hierarchy: a large selected center panel, medium neighbours, smaller angled
 * outer panels. The same cylinder is drawn as a grid behind the panels so they
 * clearly read as mounted ON the surface.
 */

export type Vec3 = [number, number, number]

export interface WallNode {
  position: Vec3
  rotationY: number
  scale: number
}

const DEG = Math.PI / 180
const R_CYL = 8 // curvature radius of the wall
const ROW_H = 2.85 // vertical spacing between rows
const T1 = 33 // side-column angle (deg)
const T2 = 54 // outer-column angle (deg)

/** The wall's curvature radius (so the backdrop grid uses the same surface). */
export const WALL_RADIUS = R_CYL
export const WALL_ROW_H = ROW_H
export const WALL_T1 = T1 * DEG
export const WALL_T2 = T2 * DEG

/** Place a panel at column angle θ (deg) and row on the curved wall. */
function place(thetaDeg: number, row: number, scale: number): WallNode {
  const t = thetaDeg * DEG
  return {
    // convex from the viewer: center nearest, sides curve away (z decreases)
    position: [R_CYL * Math.sin(t), row * ROW_H, R_CYL * (Math.cos(t) - 1)],
    // Face along the wall's outward surface normal (sin t, 0, cos t): a plane's
    // default +z facing maps to that direction under a Y-rotation of exactly t,
    // so each panel sits flush and faces the same way as the surface it's on.
    rotationY: t,
    scale
  }
}

/** Cells ordered by centrality (index 0 = selected center). */
const SLOTS: WallNode[] = [
  place(0, 0, 1.5), // 0 selected center
  place(-T1, 0, 1.0), // 1 middle-left
  place(T1, 0, 1.0), // 2 middle-right
  place(0, 1, 0.9), // 3 top-center
  place(0, -1, 0.9), // 4 bottom-center
  place(-T1, 1, 0.82), // 5 top-left
  place(T1, 1, 0.82), // 6 top-right
  place(-T1, -1, 0.82), // 7 bottom-left
  place(T1, -1, 0.82), // 8 bottom-right
  place(-T2, 0, 0.72), // outer columns (10–15)
  place(T2, 0, 0.72),
  place(-T2, 1, 0.66),
  place(T2, 1, 0.66),
  place(-T2, -1, 0.66),
  place(T2, -1, 0.66)
]

/** Lay out `count` panels on the curved wall (index 0 = center / focused). */
export function wallLayout(count: number): WallNode[] {
  if (count <= 0) return []
  if (count === 1) return [place(0, 0, 1.5)]
  if (count === 2) return [place(-20, 0, 1.2), place(20, 0, 1.2)]
  const out: WallNode[] = []
  for (let i = 0; i < count; i++) {
    const slot = SLOTS[i]
    if (slot) out.push(slot)
    else {
      const k = i - SLOTS.length
      const side = k % 2 === 0 ? -1 : 1
      const deg = side * (T2 + 14 + Math.floor(k / 2) * 12)
      const row = k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : -1
      out.push(place(deg, row, 0.6))
    }
  }
  return out
}

/**
 * Line segments tracing the concave wall surface (vertical column lines +
 * horizontal row arcs), pushed slightly behind the panels so they read as a
 * grid the panels are mounted on.
 */
export function wallGrid(): Vec3[][] {
  const back = 0.4
  const yMax = ROW_H * 1.7
  const tMax = WALL_T2 + 0.14
  const at = (t: number, y: number): Vec3 => [
    R_CYL * Math.sin(t),
    y,
    R_CYL * (Math.cos(t) - 1) - back
  ]
  const lines: Vec3[][] = []
  // vertical column lines
  const cols = [-tMax, -WALL_T2, -WALL_T1, -0.32, 0, 0.32, WALL_T1, WALL_T2, tMax]
  for (const t of cols) lines.push([at(t, -yMax), at(t, yMax)])
  // horizontal row arcs
  for (const y of [0, ROW_H, -ROW_H, yMax, -yMax]) {
    const arc: Vec3[] = []
    for (let i = 0; i <= 56; i++) arc.push(at(-tMax + 2 * tMax * (i / 56), y))
    lines.push(arc)
  }
  return lines
}
