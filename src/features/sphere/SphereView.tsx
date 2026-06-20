import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../state/store'
import { SpherePanel } from './SpherePanel'
import { SessionDetails } from './SessionDetails'
import { project, slotsFor, type Slot, type SphereMode } from './sphereLayout'
import { PlusIcon } from '../../components/Icons'

const SUB_MODES: [SphereMode, string][] = [
  ['front', 'Front Hemisphere'],
  ['full', 'Full Sphere'],
  ['ring', 'Orbit Ring']
]

/** Glowing wireframe-globe backdrop (SVG). */
function SphereGrid(): React.JSX.Element {
  return (
    <svg className="sphere-grid" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <circle className="grid-line bright" cx="300" cy="300" r="298" />
      <ellipse className="grid-line" cx="300" cy="300" rx="298" ry="210" />
      <ellipse className="grid-line" cx="300" cy="300" rx="298" ry="120" />
      <ellipse className="grid-line" cx="300" cy="300" rx="298" ry="36" />
      <ellipse className="grid-line" cx="300" cy="300" rx="210" ry="298" />
      <ellipse className="grid-line" cx="300" cy="300" rx="120" ry="298" />
      <ellipse className="grid-line" cx="300" cy="300" rx="36" ry="298" />
    </svg>
  )
}

/**
 * The Sphere view: readable live terminal panels wrapped around a glowing
 * sphere. The selected session is the large center card; the rest orbit it.
 * Panel transforms are animated by mutating the DOM directly in a rAF loop, so
 * dragging/auto-rotating many cards never triggers React re-renders.
 */
export function SphereView(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const focusedId = useStore((s) => s.focusedId)
  const selectSession = useStore((s) => s.selectSession)
  const focusSessionLarge = useStore((s) => s.focusSessionLarge)
  const openNewSession = useStore((s) => s.openNewSession)

  const [subMode, setSubMode] = useState<SphereMode>('front')
  const [radius, setRadius] = useState(330)

  const selected = sessions.find((s) => s.id === focusedId) ?? sessions[0] ?? null
  const orbit = sessions.filter((s) => s.id !== selected?.id).slice(0, 12)
  const slots = useMemo(() => slotsFor(subMode, orbit.length), [subMode, orbit.length])

  const panelRefs = useRef(new Map<string, HTMLDivElement>())
  const rot = useRef({ rx: -0.06, ry: 0 })
  const dragging = useRef<{ x: number; y: number; downX: number; downY: number; moved: boolean } | null>(
    null
  )
  const resumeAt = useRef(0)
  const frame = useRef<{ panels: { id: string; slot: Slot }[]; radius: number }>({
    panels: [],
    radius
  })

  // Keep the rAF loop's view of the layout in sync with the committed tree
  // (set in a layout effect rather than during render).
  useLayoutEffect(() => {
    frame.current = {
      panels: orbit.map((s, i) => ({ id: s.id, slot: slots[i] ?? { lon: 0, lat: 0 } })),
      radius
    }
  }, [orbit, slots, radius])

  // Re-clamp pitch when switching sub-mode (the front hemisphere is limited).
  useEffect(() => {
    const lim = subMode === 'front' ? 0.5 : 1.3
    rot.current.rx = Math.max(-lim, Math.min(lim, rot.current.rx))
  }, [subMode])

  // Stable per-id ref callbacks so the panel map isn't churned every render.
  const refCbs = useRef(new Map<string, (el: HTMLDivElement | null) => void>())
  const panelRef = (id: string) => {
    let cb = refCbs.current.get(id)
    if (!cb) {
      cb = (el) => {
        if (el) panelRefs.current.set(id, el)
        else panelRefs.current.delete(id)
      }
      refCbs.current.set(id, cb)
    }
    return cb
  }

  // Animation loop: mutate panel transforms directly (no React re-render).
  useEffect(() => {
    let raf = 0
    const loop = (t: number) => {
      const r = rot.current
      if (!dragging.current && t > resumeAt.current) r.ry += 0.0013
      const { panels, radius: R } = frame.current
      for (const { id, slot } of panels) {
        const el = panelRefs.current.get(id)
        if (!el) continue
        const p = project(slot, r.rx, r.ry)
        el.style.transform = `translate(-50%, -50%) translate3d(${(p.x * R).toFixed(1)}px, ${(p.y * R).toFixed(1)}px, 0) scale(${p.scale.toFixed(3)}) rotateY(${p.tiltY.toFixed(1)}deg) rotateX(${p.tiltX.toFixed(1)}deg)`
        el.style.opacity = p.opacity.toFixed(2)
        el.style.zIndex = String(Math.round((p.z + 1) * 200))
        el.style.pointerEvents = p.z < -0.25 ? 'none' : 'auto'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY, moved: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragging.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    d.x = e.clientX
    d.y = e.clientY
    rot.current.ry += dx * 0.006
    const lim = subMode === 'front' ? 0.5 : 1.3
    rot.current.rx = Math.max(-lim, Math.min(lim, rot.current.rx - dy * 0.006))
    if (Math.hypot(e.clientX - d.downX, e.clientY - d.downY) > 5) d.moved = true
  }
  const endDrag = (e: React.PointerEvent) => {
    const d = dragging.current
    dragging.current = null
    resumeAt.current = performance.now() + 4000
    if (d && !d.moved) {
      const id = (e.target as HTMLElement)
        .closest('[data-session-id]')
        ?.getAttribute('data-session-id')
      // Ignore clicks on the already-centered card.
      if (id && id !== selected?.id) selectSession(id)
    }
  }
  const onDoubleClick = (e: React.MouseEvent) => {
    const id = (e.target as HTMLElement)
      .closest('[data-session-id]')
      ?.getAttribute('data-session-id')
    if (id) focusSessionLarge(id)
  }
  const onWheel = (e: React.WheelEvent) => {
    setRadius((r) => Math.max(220, Math.min(480, r - e.deltaY * 0.25)))
  }

  if (!selected) {
    return (
      <main className="workspace sphere-view">
        <div className="sphere-area">
          <div className="sphere-stage">
            <SphereGrid />
            <div className="sphere-empty">
              <p>No sessions yet — create one to populate the sphere.</p>
              <button className="btn btn-primary" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="workspace sphere-view">
      <div className="sphere-area">
        <div
          className="sphere-stage"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={onDoubleClick}
          onWheel={onWheel}
        >
          <SphereGrid />
          <div className="sphere-orbits">
            {orbit.map((s) => (
              <SpherePanel key={s.id} session={s} ref={panelRef(s.id)} />
            ))}
          </div>
          <div className="sphere-center-wrap">
            <SpherePanel session={selected} center />
          </div>
        </div>

        <div className="sphere-hint">
          Drag to rotate • Scroll to zoom • Click to select • Double-click to focus
        </div>
        <div className="sphere-modes">
          {SUB_MODES.map(([m, label]) => (
            <button
              key={m}
              className={`sphere-mode-btn ${subMode === m ? 'active' : ''}`}
              onClick={() => setSubMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <SessionDetails session={selected} />
    </main>
  )
}
