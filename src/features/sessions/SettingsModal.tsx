import { useState } from 'react'
import { useStore } from '../../state/store'
import { Modal } from '../../components/Modal'
import { FolderIcon } from '../../components/Icons'
import type { Settings } from '../../types/session'

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

/** App-wide settings (defaults + terminal appearance). */
export function SettingsModal(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const closeSettings = useStore((s) => s.closeSettings)
  const saveSettings = useStore((s) => s.saveSettings)

  const [draft, setDraft] = useState<Settings>(settings)
  const [busy, setBusy] = useState(false)

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }))

  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(draft.defaultCwd || undefined)
    if (dir) set('defaultCwd', dir)
  }

  const save = async () => {
    setBusy(true)
    await saveSettings({
      defaultCommand: draft.defaultCommand.trim() || 'claude',
      defaultCwd: draft.defaultCwd.trim(),
      fontSize: clamp(Number(draft.fontSize) || 14, 8, 32),
      fontFamily: draft.fontFamily.trim() || 'monospace',
      scrollback: clamp(Math.floor(Number(draft.scrollback) || 5000), 100, 100000),
      cursorBlink: draft.cursorBlink
    })
    setBusy(false)
    closeSettings()
  }

  return (
    <Modal
      title="Settings"
      onClose={closeSettings}
      footer={
        <>
          <button className="btn" onClick={closeSettings} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="form">
        <label className="field">
          <span className="field-label">Default command</span>
          <input
            className="input"
            value={draft.defaultCommand}
            spellCheck={false}
            onChange={(e) => set('defaultCommand', e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Default working directory</span>
          <div className="field-row">
            <input
              className="input"
              value={draft.defaultCwd}
              placeholder="Home directory"
              spellCheck={false}
              onChange={(e) => set('defaultCwd', e.target.value)}
            />
            <button type="button" className="btn" onClick={browse}>
              <FolderIcon /> <span>Browse</span>
            </button>
          </div>
        </label>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">Font size</span>
            <input
              className="input"
              type="number"
              min={8}
              max={32}
              value={draft.fontSize}
              onChange={(e) => set('fontSize', Number(e.target.value))}
            />
          </label>
          <label className="field">
            <span className="field-label">Scrollback (lines)</span>
            <input
              className="input"
              type="number"
              min={100}
              max={100000}
              step={100}
              value={draft.scrollback}
              onChange={(e) => set('scrollback', Number(e.target.value))}
            />
          </label>
        </div>

        <label className="field">
          <span className="field-label">Font family</span>
          <input
            className="input"
            value={draft.fontFamily}
            spellCheck={false}
            onChange={(e) => set('fontFamily', e.target.value)}
          />
        </label>

        <label className="field-check">
          <input
            type="checkbox"
            checked={draft.cursorBlink}
            onChange={(e) => set('cursorBlink', e.target.checked)}
          />
          <span>Blinking cursor</span>
        </label>
      </div>
    </Modal>
  )
}
