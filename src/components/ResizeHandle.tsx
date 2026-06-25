import { useRef } from 'react'

/**
 * A thin draggable divider on an edge of a panel. For left/right it reports the
 * pointer's clientX; for top/bottom it reports clientY. The parent maps that to a
 * width or height.
 */
export function ResizeHandle({
  side,
  onResize
}: {
  side: 'left' | 'right' | 'top' | 'bottom'
  onResize: (clientPos: number) => void
}): React.JSX.Element {
  const dragging = useRef(false)
  // A left/right divider is a vertical bar (horizontal resize → clientX).
  const horizontalResize = side === 'left' || side === 'right'
  return (
    <div
      className={`resize-handle resize-${side}`}
      role="separator"
      aria-orientation={horizontalResize ? 'vertical' : 'horizontal'}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (dragging.current) onResize(horizontalResize ? e.clientX : e.clientY)
      }}
      onPointerUp={(e) => {
        dragging.current = false
        e.currentTarget.releasePointerCapture?.(e.pointerId)
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
    />
  )
}
