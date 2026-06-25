import { memo, useEffect, useReducer, useRef, useState } from 'react'
import { activity } from '../../state/sessionActivity'
import { terminals } from '../../state/terminals'

/**
 * Lightweight, readable terminal preview for a dashboard/sphere card: the last
 * `rows` lines of a session's output.
 *
 * When a live xterm exists for the session (e.g. it's the selected session, so
 * its real terminal is mounted in the details panel), we snapshot that buffer —
 * which renders a full-screen TUI like Claude's correctly, with color. Sessions
 * without a mounted terminal fall back to the rolling escape-stripped text tail
 * (a flat line buffer that can't represent cursor-addressed TUIs, but is cheap
 * and scales to many cards). Only renders while on-screen (IntersectionObserver)
 * and re-renders only on its own throttled output — memoized so a parent's 1s
 * tick re-render never recomputes it.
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

  // Prefer the real terminal buffer (correct TUI + color) when one is mounted;
  // otherwise fall back to the cheap rolling text tail.
  const snap = visible ? terminals.snapshot(sessionId, rows) : null
  const segLines = snap && snap.length ? snap : null
  const textLines = !segLines && visible ? activity.getLines(sessionId, rows) : []

  return (
    <div className="terminal-preview" ref={ref} style={{ ['--rows' as string]: String(rows) }}>
      {segLines ? (
        segLines.map((segs, i) => (
          <div className="preview-line" key={i}>
            {segs.length
              ? segs.map((s, j) => (
                  <span key={j} style={s.color ? { color: s.color } : undefined}>
                    {s.text}
                  </span>
                ))
              : ' '}
          </div>
        ))
      ) : textLines.length > 0 ? (
        textLines.map((line, i) => (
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
