import { useEffect, useRef, useState } from 'react'
import type { SessionMeta } from '../../types/session'
import { useStore } from '../../state/store'
import { PinIcon, FolderIcon } from '../../components/Icons'

/**
 * Always-on editable identity fields for the inspector: the session name (styled
 * as the panel title), description, and working directory (with a Browse button
 * and path validation). Drafts are local state; the parent remounts this keyed by
 * session id, so the drafts reset when a different session is selected. Commits go
 * through the existing store actions on blur (and Enter for the single-line name).
 */
export function InspectorFields({ session }: { session: SessionMeta }): React.JSX.Element {
  const rename = useStore((s) => s.rename)
  const update = useStore((s) => s.update)
  const togglePin = useStore((s) => s.togglePin)

  const [name, setName] = useState(session.name)
  const [desc, setDesc] = useState(session.description)
  const [cwd, setCwd] = useState(session.cwd)
  const [cwdError, setCwdError] = useState<string | null>(null)

  // Latest drafts + session, so the unmount flush below reads current values
  // instead of stale closure captures.
  const nameRef = useRef(name)
  const descRef = useRef(desc)
  const cwdRef = useRef(cwd)
  const sessionRef = useRef(session)
  nameRef.current = name
  descRef.current = desc
  cwdRef.current = cwd
  sessionRef.current = session

  // Clicking away (empty space deselects, or selecting another panel) unmounts
  // this inspector and can pre-empt the inputs' onBlur, dropping an in-progress
  // edit. Flush any pending name/description/cwd change on unmount so it persists.
  useEffect(() => {
    return () => {
      const s = sessionRef.current
      const n = nameRef.current.trim()
      if (n && n !== s.name) rename(s.id, n)
      if (descRef.current !== s.description) update(s.id, { description: descRef.current })
      const c = cwdRef.current.trim()
      if (c && c !== s.cwd) {
        void window.agentAPI.validateDir(c).then((check) => {
          if (check.ok) update(s.id, { cwd: c })
        })
      }
    }
  }, [rename, update])

  const isRunning = session.status === 'running'

  const commitName = (): void => {
    const v = name.trim()
    if (v && v !== session.name) {
      rename(session.id, v)
      setName(v)
    } else {
      setName(session.name)
    }
  }

  const commitDesc = (): void => {
    if (desc !== session.description) update(session.id, { description: desc })
  }

  const commitCwd = async (next: string): Promise<void> => {
    const v = next.trim()
    if (!v) {
      setCwd(session.cwd)
      setCwdError(null)
      return
    }
    if (v === session.cwd) {
      setCwdError(null)
      return
    }
    const check = await window.agentAPI.validateDir(v)
    if (!check.ok) {
      setCwdError(check.error ?? 'Invalid directory')
      return
    }
    setCwdError(null)
    update(session.id, { cwd: v })
  }

  const browse = async (): Promise<void> => {
    const dir = await window.agentAPI.selectDirectory(cwd || undefined)
    if (!dir) return
    setCwd(dir)
    await commitCwd(dir)
  }

  return (
    <>
      <div className="details-head">
        <input
          className="details-name-input"
          value={name}
          spellCheck={false}
          title={session.name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') {
              setName(session.name)
              e.currentTarget.blur()
            }
          }}
        />
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={15} />
        </button>
      </div>

      <div className="details-fields">
        <label className="details-field">
          <span className="field-label">Description</span>
          <textarea
            className="input"
            value={desc}
            placeholder="Add a description…"
            rows={2}
            maxLength={280}
            spellCheck={false}
            onChange={(e) => setDesc(e.target.value)}
            onBlur={commitDesc}
          />
        </label>

        <label className="details-field">
          <span className="field-label">Working directory</span>
          <div className="field-row">
            <input
              className="input"
              value={cwd}
              spellCheck={false}
              onChange={(e) => {
                setCwd(e.target.value)
                if (cwdError) setCwdError(null)
              }}
              onBlur={(e) => void commitCwd(e.target.value)}
            />
            <button type="button" className="btn" onClick={browse}>
              <FolderIcon /> <span>Browse</span>
            </button>
          </div>
          {cwdError && <span className="details-field-error">{cwdError}</span>}
          {isRunning && <span className="details-field-hint">Applies on next restart</span>}
        </label>
      </div>
    </>
  )
}
