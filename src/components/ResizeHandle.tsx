import { useRef } from 'react'

/**
 * A thin draggable divider positioned on the left or right edge of a panel.
 * Reports the pointer's clientX while dragging; the parent maps it to a width.
 */
export function ResizeHandle({
  side,
  onResize
}: {
  side: 'left' | 'right'
  onResize: (clientX: number) => void
}): React.JSX.Element {
  const dragging = useRef(false)
  return (
    <div
      className={`resize-handle resize-${side}`}
      role="separator"
      aria-orientation="vertical"
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (dragging.current) onResize(e.clientX)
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
