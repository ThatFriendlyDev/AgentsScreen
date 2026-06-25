/**
 * Geometry helpers for the fibonacci-globe Sphere view: an even point
 * distribution on a sphere surface, a soft radial glow texture for the additive
 * node glow / starfield, and the per-status node color mapping.
 */
import { CanvasTexture, type Texture } from 'three'
import type { SessionStatus } from '../../types/session'

export type Vec3 = [number, number, number]

/** Radius of the globe the session nodes are distributed on. */
export const GLOBE_RADIUS = 2.25

/**
 * `n` points spread evenly over a sphere of radius `rad` using the fibonacci
 * (golden-angle) spiral — the classic even distribution the handoff uses.
 */
export function fibonacciSphere(n: number, rad: number): Vec3[] {
  const pts: Vec3[] = []
  const off = 2 / n
  const inc = Math.PI * (3 - Math.sqrt(5)) // golden angle
  for (let i = 0; i < n; i++) {
    const y = i * off - 1 + off / 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const phi = i * inc
    pts.push([Math.cos(phi) * r * rad, y * rad, Math.sin(phi) * r * rad])
  }
  return pts
}

/** Soft white radial-gradient sprite texture (tinted per-node via material color). */
export function makeGlowTexture(): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0.0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.2, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.5, 'rgba(255,255,255,0.16)')
  grd.addColorStop(1.0, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new CanvasTexture(c)
  t.needsUpdate = true
  return t
}

/** Status → glow color, using the redesign's status tokens. */
export const STATUS_COLOR: Record<SessionStatus, string> = {
  running: '#34d399', // --running
  error: '#fb7185', // --error
  exited: '#fbbf24', // --starting (notable non-fatal end)
  stopped: '#8b97b3' // --stopped
}

/** Accent teal used for the selection ring + selected label border. */
export const SPHERE_ACCENT = '#2dd4bf'
