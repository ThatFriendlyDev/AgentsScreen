import { useState } from 'react'
import { useStore } from '../../state/store'
import { Modal } from '../../components/Modal'
import { SessionFormFields, envFromRows, type SessionFormState } from './SessionFormFields'

/** Modal for editing an existing session's configuration. Mounted keyed by id. */
export function EditSessionModal(): React.JSX.Element {
  const editSessionId = useStore((s) => s.editSessionId)
  const session = useStore((s) => s.sessions.find((x) => x.id === editSessionId))
  const closeEditSession = useStore((s) => s.closeEditSession)
  const update = useStore((s) => s.update)

  const [form, setForm] = useState<SessionFormState>(() => ({
    name: session?.name ?? '',
    description: session?.description ?? '',
    command: session?.command ?? '',
    cwd: session?.cwd ?? '',
    color: session?.color ?? '',
    envRows: session
      ? [
          ...Object.entries(session.env).map(([key, value]) => ({ key, value })),
          { key: '', value: '' }
        ]
      : [{ key: '', value: '' }]
  }))
  const [autoStart, setAutoStart] = useState(session?.autoStart ?? false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!session) return <></>

  const patch = (p: Partial<SessionFormState>) => setForm((f) => ({ ...f, ...p }))

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmedCommand = form.command.trim()
    if (!trimmedCommand) {
      setError('Command is required.')
      return
    }
    if (form.cwd.trim()) {
      const check = await window.agentAPI.validateDir(form.cwd.trim())
      if (!check.ok) {
        setError(check.error ?? 'Invalid working directory.')
        return
      }
    }
    setBusy(true)
    await update(session.id, {
      name: form.name.trim() || undefined,
      description: form.description.trim(),
      command: trimmedCommand,
      cwd: form.cwd.trim(),
      env: envFromRows(form.envRows),
      autoStart,
      color: form.color
    })
    setBusy(false)
    closeEditSession()
  }

  return (
    <Modal
      title="Edit session"
      onClose={closeEditSession}
      footer={
        <>
          <button className="btn" onClick={closeEditSession} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form className="form" onSubmit={save}>
        <SessionFormFields value={form} onChange={patch} />

        <label className="field-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          <span>Start automatically at app launch</span>
        </label>

        {error && <div className="form-error">{error}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
