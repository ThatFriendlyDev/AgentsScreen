import { useStore } from '../state/store'

/** Bottom-center transient toast notification. Auto-dismissed by the store. */
export function Toast(): React.JSX.Element {
  const toast = useStore((s) => s.toast)
  if (!toast) return <></>
  return (
    <div className="toast" role="status" aria-live="polite">
      {toast}
    </div>
  )
}
