import { useState } from 'react'
import { useStore } from '../state/store'
import { Modal } from './Modal'
import { PlusIcon, TrashIcon, FolderIcon } from './Icons'

interface EnvRow {
  key: string
  value: string
}

/** Modal for configuring and starting a new agent session. */
export function NewSessionModal(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const closeNewSession = useStore((s) => s.closeNewSession)
  const createSession = useStore((s) => s.createSession)

  const [name, setName] = useState('')
  const [command, setCommand] = useState(settings.defaultCommand || 'claude')
  const [cwd, setCwd] = useState(settings.defaultCwd || '')
  const [autoStart, setAutoStart] = useState(true)
  const [envRows, setEnvRows] = useState<EnvRow[]>([{ key: '', value: '' }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(cwd || undefined)
    if (dir) setCwd(dir)
  }

  const setRow = (i: number, patch: Partial<EnvRow>) => {
    setEnvRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  }
  const addRow = () => setEnvRows((rows) => [...rows, { key: '', value: '' }])
  const removeRow = (i: number) =>
    setEnvRows((rows) => (rows.length === 1 ? [{ key: '', value: '' }] : rows.filter((_, idx) => idx !== i)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedCommand = command.trim()
    if (!trimmedCommand) {
      setError('Command is required.')
      return
    }

    // Validate the working directory (empty is allowed → defaults to home).
    if (cwd.trim()) {
      const check = await window.agentAPI.validateDir(cwd.trim())
      if (!check.ok) {
        setError(check.error ?? 'Invalid working directory.')
        return
      }
    }

    const env: Record<string, string> = {}
    for (const row of envRows) {
      const key = row.key.trim()
      if (key) env[key] = row.value
    }

    setBusy(true)
    const created = await createSession({
      name: name.trim() || undefined,
      command: trimmedCommand,
      cwd: cwd.trim() || undefined,
      env,
      autoStart
    })
    setBusy(false)

    if (!created) {
      setError('Failed to create session.')
    }
    // On success the store closes the modal.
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
        <label className="field">
          <span className="field-label">Session name</span>
          <input
            className="input"
            value={name}
            placeholder="Optional — defaults to the command name"
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Command</span>
          <input
            className="input"
            value={command}
            placeholder="claude"
            spellCheck={false}
            onChange={(e) => setCommand(e.target.value)}
          />
          <span className="field-hint">
            e.g. <code>claude</code>, <code>claude --dangerously-skip-permissions</code>
          </span>
        </label>

        <label className="field">
          <span className="field-label">Working directory</span>
          <div className="field-row">
            <input
              className="input"
              value={cwd}
              placeholder="Defaults to your home directory"
              spellCheck={false}
              onChange={(e) => setCwd(e.target.value)}
            />
            <button type="button" className="btn" onClick={browse} title="Browse…">
              <FolderIcon /> <span>Browse</span>
            </button>
          </div>
        </label>

        <div className="field">
          <span className="field-label">Environment variables</span>
          <div className="env-list">
            {envRows.map((row, i) => (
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

        <label className="field-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          <span>Start immediately</span>
        </label>

        {error && <div className="form-error">{error}</div>}

        {/* Hidden submit so Enter submits the form. */}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
