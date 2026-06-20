import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Lightweight dropdown menu: a trigger plus a panel that closes on outside
 * click or Escape. `children` receives a `close` callback.
 */
export function PopMenu({
  trigger,
  children,
  align = 'right'
}: {
  trigger: (toggle: () => void, open: boolean) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div className="popmenu" ref={ref}>
      {trigger(() => setOpen((o) => !o), open)}
      {open && <div className={`popmenu-panel align-${align}`}>{children(() => setOpen(false))}</div>}
    </div>
  )
}
