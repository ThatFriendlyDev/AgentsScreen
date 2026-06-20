import { useEffect, useRef } from 'react'
import { useStore } from '../../state/store'
import { terminals } from '../../state/terminals'

/** Pushes a fit + the resulting size to the PTY. */
function fitAndResize(id: string): void {
  const dims = terminals.fit(id)
  if (dims) window.agentAPI.resize(id, dims.cols, dims.rows)
}

/**
 * Mounts a session's (reparented) xterm element into this panel. The terminal
 * instance itself lives in the registry and survives across panels/modes — this
 * component only attaches/detaches it and keeps it sized to the container.
 */
export function TerminalMount({ sessionId }: { sessionId: string }): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const settings = useStore((s) => s.settings)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    terminals.ensure(sessionId, useStore.getState().settings)
    terminals.attach(sessionId, container)

    const ro = new ResizeObserver(() => fitAndResize(sessionId))
    ro.observe(container)
    const raf = requestAnimationFrame(() => fitAndResize(sessionId))

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      // Park the terminal in the pool — it stays alive for its next slot.
      terminals.detach(sessionId)
    }
  }, [sessionId])

  // Apply live setting changes (font, scrollback…) and re-fit.
  useEffect(() => {
    terminals.applyOptions(sessionId, settings)
    fitAndResize(sessionId)
  }, [sessionId, settings])

  return <div className="terminal-mount" ref={containerRef} />
}
