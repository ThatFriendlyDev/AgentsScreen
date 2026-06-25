import { useState } from 'react'
import { useStore, type LayoutTarget } from '../../state/store'
import { Modal } from '../../components/Modal'
import { ACCENT_COLORS } from '../../types/session'
import { envFromRows, type SessionFormState, type EnvRow } from './SessionFormFields'
import { ColorPicker } from './ColorPicker'
import { FolderIcon, PlusIcon, TrashIcon } from '../../components/Icons'

const COMMAND_CHIPS = ['claude', 'claude --resume', 'claude --continue']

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
  const [target] = useState<LayoutTarget>('current')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (p: Partial<SessionFormState>) => setForm((f) => ({ ...f, ...p }))

  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(form.cwd || undefined)
    if (dir) patch({ cwd: dir })
  }

  const setRow = (i: number, p: Partial<EnvRow>) =>
    patch({ envRows: form.envRows.map((r, idx) => (idx === i ? { ...r, ...p } : r)) })
  const addRow = () => patch({ envRows: [...form.envRows, { key: '', value: '' }] })
  const removeRow = (i: number) =>
    patch({
      envRows:
        form.envRows.length === 1
          ? [{ key: '', value: '' }]
          : form.envRows.filter((_, idx) => idx !== i)
    })

  const submit = async (autoStart: boolean) => {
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
          <button
            className="btn"
            onClick={() => void submit(false)}
            disabled={busy}
          >
            {busy ? 'Creating…' : 'Create'}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void submit(true)}
            disabled={busy}
          >
            {busy ? 'Creating…' : 'Create & Start'}
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(true)
        }}
      >
        {/* Name */}
        <label className="field">
          <span className="field-label">
            Name <span style={{ color: 'var(--text-faint)', fontWeight: 400 }}>(optional)</span>
          </span>
          <input
            className="input"
            value={form.name}
            placeholder="Defaults to the command name"
            autoFocus
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>

        {/* Working directory */}
        <label className="field">
          <span className="field-label">Working directory</span>
          <div className="field-row">
            <input
              className="input"
              value={form.cwd}
              placeholder="Defaults to your home directory"
              spellCheck={false}
              onChange={(e) => patch({ cwd: e.target.value })}
            />
            <button type="button" className="btn" onClick={() => void browse()}>
              <FolderIcon size={14} /> Browse
            </button>
          </div>
        </label>

        {/* Command + quick-chips */}
        <div className="field">
          <span className="field-label">Command</span>
          <input
            className="input"
            value={form.command}
            placeholder="claude"
            spellCheck={false}
            onChange={(e) => patch({ command: e.target.value })}
          />
          <div className="ns-cmd-chips">
            {COMMAND_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                className={`ns-cmd-chip${form.command === chip ? ' ns-cmd-chip-active' : ''}`}
                onClick={() => patch({ command: chip })}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Accent color */}
        <div className="field">
          <span className="field-label">Accent color</span>
          <ColorPicker value={form.color} onChange={(c) => patch({ color: c })} />
        </div>

        {/* Description */}
        <label className="field">
          <span className="field-label">Description</span>
          <textarea
            className="input"
            value={form.description}
            placeholder="Optional — shown on the session's Sphere panel"
            rows={2}
            maxLength={280}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>

        {/* Environment variables */}
        <div className="field">
          <span className="field-label">Environment variables</span>
          <div className="env-list">
            {form.envRows.map((row, i) => (
              <div className="env-row" key={i}>
                <input
                  className="input"
                  value={row.key}
                  placeholder="KEY"
                  spellCheck={false}
                  onChange={(e) => setRow(i, { key: e.target.value })}
                />
                <span className="env-eq">=</span>
                <input
                  className="input"
                  value={row.value}
                  placeholder="value"
                  spellCheck={false}
                  onChange={(e) => setRow(i, { value: e.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove"
                  onClick={() => removeRow(i)}
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-sm" onClick={addRow}>
            <PlusIcon size={14} /> <span>Add variable</span>
          </button>
        </div>

        {error && <div className="form-error">{error}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
