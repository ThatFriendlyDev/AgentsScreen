import { ColorPicker } from './ColorPicker'
import { PlusIcon, TrashIcon, FolderIcon } from '../../components/Icons'

export interface EnvRow {
  key: string
  value: string
}

export interface SessionFormState {
  name: string
  description: string
  command: string
  cwd: string
  color: string
  envRows: EnvRow[]
}

/** Build a clean env record from the form's key/value rows (blank keys dropped). */
export function envFromRows(rows: EnvRow[]): Record<string, string> {
  const env: Record<string, string> = {}
  for (const row of rows) {
    const key = row.key.trim()
    if (key) env[key] = row.value
  }
  return env
}

/** Shared field block for the New and Edit session modals (controlled). */
export function SessionFormFields({
  value,
  onChange,
  autoFocusName = true
}: {
  value: SessionFormState
  onChange: (patch: Partial<SessionFormState>) => void
  autoFocusName?: boolean
}): React.JSX.Element {
  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(value.cwd || undefined)
    if (dir) onChange({ cwd: dir })
  }
  const setRow = (i: number, patch: Partial<EnvRow>) =>
    onChange({ envRows: value.envRows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) })
  const addRow = () => onChange({ envRows: [...value.envRows, { key: '', value: '' }] })
  const removeRow = (i: number) =>
    onChange({
      envRows:
        value.envRows.length === 1
          ? [{ key: '', value: '' }]
          : value.envRows.filter((_, idx) => idx !== i)
    })

  return (
    <>
      <label className="field">
        <span className="field-label">Session name</span>
        <input
          className="input"
          value={value.name}
          placeholder="Optional — defaults to the command name"
          autoFocus={autoFocusName}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field-label">Description</span>
        <textarea
          className="input"
          value={value.description}
          placeholder="Optional — shown on the session's Sphere panel"
          rows={2}
          maxLength={280}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field-label">Command</span>
        <input
          className="input"
          value={value.command}
          placeholder="claude"
          spellCheck={false}
          onChange={(e) => onChange({ command: e.target.value })}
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
            value={value.cwd}
            placeholder="Defaults to your home directory"
            spellCheck={false}
            onChange={(e) => onChange({ cwd: e.target.value })}
          />
          <button type="button" className="btn" onClick={browse}>
            <FolderIcon /> <span>Browse</span>
          </button>
        </div>
      </label>

      <div className="field">
        <span className="field-label">Accent color</span>
        <ColorPicker value={value.color} onChange={(c) => onChange({ color: c })} />
      </div>

      <div className="field">
        <span className="field-label">Environment variables</span>
        <div className="env-list">
          {value.envRows.map((row, i) => (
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
    </>
  )
}
