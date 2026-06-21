import { memo, useEffect, useReducer, useRef, useState } from 'react'
import { activity } from '../../state/sessionActivity'

/**
 * Lightweight, readable terminal preview for a dashboard card: the last `rows`
 * lines of a session's output, from a rolling text buffer (no per-session
 * terminal emulator, so it scales). Only renders while the card is on-screen
 * (IntersectionObserver) and re-renders only on its own throttled output —
 * memoized so a parent's 1s tick re-render never recomputes it.
 */
function TerminalPreviewImpl({
  sessionId,
  started,
  rows = 12,
  always = false
}: {
  sessionId: string
  started: boolean
  rows?: number
  /** Skip the IntersectionObserver gate (e.g. inside a CSS-3D layer). */
  always?: boolean
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(always)
  const [, bump] = useReducer((c: number) => c + 1, 0)

  useEffect(() => {
    if (always) return
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => setVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.01 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [always])

  // Subscribe to (throttled) output only while visible. The visible->true state
  // change already triggers a render that reads current output, so no extra bump.
  useEffect(() => {
    if (!visible) return
    return activity.subscribe(sessionId, bump)
  }, [visible, sessionId])

  const lines = visible ? activity.getLines(sessionId, rows) : []

  return (
    <div className="terminal-preview" ref={ref} style={{ ['--rows' as string]: String(rows) }}>
      {lines.length > 0 ? (
        lines.map((line, i) => (
          <div className="preview-line" key={i}>
            {line || ' '}
          </div>
        ))
      ) : (
        <div className="preview-empty">{started ? 'waiting for output…' : 'not started'}</div>
      )}
    </div>
  )
}

export const TerminalPreview = memo(TerminalPreviewImpl)
