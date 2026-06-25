import { useEffect } from 'react'
import { useStore } from '../state/store'

/** Styled destructive-action confirm dialog (replaces window.confirm). */
export function ConfirmDialog(): React.JSX.Element {
  const confirm = useStore((s) => s.confirm)
  const closeConfirm = useStore((s) => s.closeConfirm)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeConfirm()
      }
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [closeConfirm])

  if (!confirm) return <></>

  const handleConfirm = () => {
    confirm.onConfirm()
    closeConfirm()
  }

  return (
    <div className="modal-overlay" onMouseDown={closeConfirm}>
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="confirm-header">
          <h2 id="confirm-title" className="confirm-title">{confirm.title}</h2>
        </div>
        <div className="confirm-body">
          <p id="confirm-body" className="confirm-text">{confirm.body}</p>
        </div>
        <div className="confirm-footer">
          <button className="btn" onClick={closeConfirm}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={handleConfirm} autoFocus>
            {confirm.label}
          </button>
        </div>
      </div>
    </div>
  )
}
