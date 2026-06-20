import { useEffect, useReducer, useRef, useState } from 'react'
import { activity } from '../../state/sessionActivity'

/**
 * Lightweight, readable terminal preview for a dashboard card: the last `rows`
 * lines of a session's output, from a rolling text buffer (no per-session
 * terminal emulator, so it scales to many sessions). Only renders while the
 * card is on-screen (IntersectionObserver) and re-renders at most once per
 * animation frame on output.
 */
export function TerminalPreview({
  sessionId,
  started,
  rows = 12
}: {
  sessionId: string
  started: boolean
  rows?: number
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [, bump] = useReducer((c: number) => c + 1, 0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => setVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.01 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    bump()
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
