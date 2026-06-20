/**
 * Evenly distribute N points on a sphere surface using the Fibonacci sphere
 * algorithm, so session nodes are nicely spaced for any count.
 */
export function fibonacciSpherePositions(
  count: number,
  radius = 2.5
): [number, number, number][] {
  const out: [number, number, number][] = []
  if (count <= 0) return out
  if (count === 1) return [[0, 0, radius]]

  const golden = Math.PI * (3 - Math.sqrt(5)) // golden angle
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2 // y from 1 to -1
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = golden * i
    out.push([Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius])
  }
  return out
}
