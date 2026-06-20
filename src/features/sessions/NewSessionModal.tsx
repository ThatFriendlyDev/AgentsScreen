import { useState } from 'react'
import { useStore, type LayoutTarget } from '../../state/store'
import { Modal } from '../../components/Modal'
import { ColorPicker } from './ColorPicker'
import { PlusIcon, TrashIcon, FolderIcon } from '../../components/Icons'
import { ACCENT_COLORS } from '../../types/session'

interface EnvRow {
  key: string
  value: string
}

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

  const [name, setName] = useState('')
  const [command, setCommand] = useState(settings.defaultCommand || 'claude')
  const [cwd, setCwd] = useState(settings.defaultCwd || '')
  const [autoStart, setAutoStart] = useState(true)
  const [color, setColor] = useState(ACCENT_COLORS[sessionCount % ACCENT_COLORS.length])
  const [target, setTarget] = useState<LayoutTarget>('current')
  const [envRows, setEnvRows] = useState<EnvRow[]>([{ key: '', value: '' }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(cwd || undefined)
    if (dir) setCwd(dir)
  }
  const setRow = (i: number, patch: Partial<EnvRow>) =>
    setEnvRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const addRow = () => setEnvRows((rows) => [...rows, { key: '', value: '' }])
  const removeRow = (i: number) =>
    setEnvRows((rows) =>
      rows.length === 1 ? [{ key: '', value: '' }] : rows.filter((_, idx) => idx !== i)
    )

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmedCommand = command.trim()
    if (!trimmedCommand) {
      setError('Command is required.')
      return
    }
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
    await createSession(
      {
        name: name.trim() || undefined,
        command: trimmedCommand,
        cwd: cwd.trim() || undefined,
        env,
        autoStart,
        color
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
            <button type="button" className="btn" onClick={browse}>
              <FolderIcon /> <span>Browse</span>
            </button>
          </div>
        </label>

        <div className="field">
          <span className="field-label">Accent color</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>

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
