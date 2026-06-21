/**
 * Curved-wall (shallow cylindrical arc) layout for the session panels — a 3D
 * mission-control display. Panels sit on a cylinder arc so the wall curves away
 * at the sides (depth), but they're oriented to face MOSTLY toward the camera
 * (a gentle tilt, not full tangent), so every panel stays readable. No back
 * panels, no extreme top/bottom — only a front arc with up to three rows.
 */

export type Vec3 = [number, number, number]

const DEG = Math.PI / 180
const R_CYL = 3.8 // arc radius (scene units) — shallow curve
const ROW_H = 1.78 // vertical spacing between rows
const TILT = 0.52 // fraction of the arc angle applied as tilt (gentle, readable)

export interface WallNode {
  position: Vec3
  normal: Vec3
}

/**
 * Curved-wall cells as (angle°, row), ordered by centrality. Index 0 is the
 * dead-center cell (the focused session). Rows: 0 = middle, +1 = upper,
 * -1 = lower. Ordering follows the count rules: ≤4 one row, 5–8 two rows,
 * 9–16 three rows.
 */
const WALL: [number, number][] = [
  [0, 0], // 0  center (focused)
  [-36, 0], // 1  mid sides
  [36, 0], // 2
  [0, 1], // 3  upper-center  → 5: a balanced + cross
  [0, -1], // 4  lower-center
  [-32, 1], // 5  upper sides
  [32, 1], // 6
  [-32, -1], // 7  lower sides → 9: a clean 3x3
  [32, -1], // 8
  [-63, 0], // 9  mid far
  [63, 0], // 10
  [-57, 1], // 11 upper far
  [57, 1], // 12
  [-57, -1], // 13 lower far
  [57, -1], // 14
  [-49, 0], // 15
  [49, 0] // 16
]

function place(angleDeg: number, row: number): WallNode {
  const a = angleDeg * DEG
  const ta = a * TILT // gentle tilt: panels face mostly toward the camera
  return {
    position: [R_CYL * Math.sin(a), row * ROW_H, R_CYL * Math.cos(a) - R_CYL],
    normal: [Math.sin(ta), 0, Math.cos(ta)]
  }
}

/** Lay out `count` panels on the curved wall (index 0 = center / focused). */
export function wallLayout(count: number): WallNode[] {
  if (count <= 0) return []
  if (count === 1) return [place(0, 0)]
  if (count === 2) return [place(-24, 0), place(24, 0)] // two side-by-side
  const out: WallNode[] = []
  for (let i = 0; i < count; i++) {
    const slot = WALL[i]
    if (slot) {
      out.push(place(slot[0], slot[1]))
    } else {
      // Overflow (>17 sessions): widen the arc, cycle rows.
      const k = i - WALL.length
      const angle = (k % 2 === 0 ? -1 : 1) * (70 + Math.floor(k / 2) * 7)
      out.push(place(angle, k % 3 === 0 ? 0 : k % 3 === 1 ? 1 : -1))
    }
  }
  return out
}
