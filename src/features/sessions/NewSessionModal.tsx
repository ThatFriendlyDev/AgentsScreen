import { useState } from 'react'
import { useStore, type LayoutTarget } from '../../state/store'
import { Modal } from '../../components/Modal'
import { ACCENT_COLORS } from '../../types/session'
import { SessionFormFields, envFromRows, type SessionFormState } from './SessionFormFields'

const TARGETS: { value: LayoutTarget; label: string }[] = [
  { value: 'current', label: 'Open in current view' },
  { value: 'grid', label: 'Add to workspace' },
  { value: 'background', label: 'Background only' }
]

/** Modal for configuring and starting a new agent session. */
export function NewSessionModal(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const sessionCount = useStore((s) => s.sessions.length)
  const closeNewSession = useStore((s) => s.closeNewSession)
  const createSession = useStore((s) => s.createSession)

  const [form, setForm] = useState<SessionFormState>({
    name: '',
    description: '',
    command: settings.defaultCommand || 'claude',
    cwd: settings.defaultCwd || '',
    color: ACCENT_COLORS[sessionCount % ACCENT_COLORS.length],
    envRows: [{ key: '', value: '' }]
  })
  const [autoStart, setAutoStart] = useState(true)
  const [target, setTarget] = useState<LayoutTarget>('current')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (p: Partial<SessionFormState>) => setForm((f) => ({ ...f, ...p }))

  const submit = async (e: React.FormEvent) => {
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
    await createSession(
      {
        name: form.name.trim() || undefined,
        description: form.description.trim() || undefined,
        command: trimmedCommand,
        cwd: form.cwd.trim() || undefined,
        env: envFromRows(form.envRows),
        autoStart,
        color: form.color
      },
      target
    )
    setBusy(false)
    // Store closes the modal on success.
  }

  return (
    <Modal
      title="New session"
      onClose={closeNewSession}
      footer={
        <>
          <button className="btn" onClick={closeNewSession} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? 'Creating…' : 'Create session'}
          </button>
        </>
      }
    >
      <form className="form" onSubmit={submit}>
        <SessionFormFields value={form} onChange={patch} />

        <label className="field">
          <span className="field-label">Open as</span>
          <select
            className="input"
            value={target}
            onChange={(e) => setTarget(e.target.value as LayoutTarget)}
          >
            {TARGETS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          <span>Start immediately</span>
        </label>

        {error && <div className="form-error">{error}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
