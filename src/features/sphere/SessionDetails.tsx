import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { activity } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { relativeTime, shortDuration, tokenEstimate } from '../dashboard/format'
import { ActivityChart } from './ActivityChart'
import { StatusDot } from '../../components/StatusDot'
import { ResizeHandle } from '../../components/ResizeHandle'
import {
  RestartIcon,
  StopIcon,
  PlayIcon,
  DuplicateIcon,
  FolderIcon,
  TrashIcon,
  PinIcon,
  CloseIcon,
  CopyIcon
} from '../../components/Icons'

/**
 * Right-hand details panel for the selected session (Phase 6 redesign).
 * Layout (top → bottom):
 *   • Header: status dot + editable name + pin toggle + collapse (✕)
 *   • Status badge + "PID … · up …" uptime line
 *   • Contextual primary (full-width: Start if stopped / Stop if running)
 *   • 2×2 action grid: Restart · Open Dir · Duplicate · Delete
 *   • Details section: Command chip, Directory + copy, Started, Last active, PID
 *   • Tokens: in/out split bar + "Xk in / Yk out" + total + sparkline
 *   • Description: editable textarea + working-directory field (Browse)
 *
 * The interactive terminal lives in the Sphere view's bottom dock — no TerminalMount here.
 * Resizable via the left-edge handle.
 *
 * Hard constraints kept:
 *   - `.details-panel` class on the <aside>
 *   - `.details-name-input` class on the name <input> (workspace-smoke.cjs reads .value)
 *   - No TerminalMount rendered here
 */
export function SessionDetails({
  session,
  width,
  onResize
}: {
  session: SessionMeta
  width: number
  onResize: (clientX: number) => void
}): React.JSX.Element {
  const { lastOutputAt } = useSessionActivity(session)
  useStore((s) => s.nowTick)

  // Store actions
  const rename = useStore((s) => s.rename)
  const update = useStore((s) => s.update)
  const togglePin = useStore((s) => s.togglePin)
  const restart = useStore((s) => s.restart)
  const stop = useStore((s) => s.stop)
  const start = useStore((s) => s.start)
  const duplicate = useStore((s) => s.duplicate)
  const openCwd = useStore((s) => s.openCwd)
  const requestRemove = useStore((s) => s.requestRemove)

  // Editable fields: name, description, working directory
  const [name, setName] = useState(session.name)
  const [desc, setDesc] = useState(session.description)
  const [cwd, setCwd] = useState(session.cwd)
  const [cwdError, setCwdError] = useState<string | null>(null)

  // Refs for the unmount flush (avoids stale closures)
  const nameRef = useRef(name)
  const descRef = useRef(desc)
  const cwdRef = useRef(cwd)
  const sessionRef = useRef(session)
  nameRef.current = name
  descRef.current = desc
  cwdRef.current = cwd
  sessionRef.current = session

  // Flush pending edits on unmount (e.g. clicking away pre-empts onBlur)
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
  const now = Date.now()

  // Uptime
  const uptimeStr = session.startedAt ? shortDuration(now - session.startedAt) : null

  // Token data
  const inBytes = activity.inputBytes(session.id)
  const outBytes = activity.printableBytes(session.id)
  const inTok = tokenEstimate(inBytes)
  const outTok = tokenEstimate(outBytes)
  const totalTok = tokenEstimate(inBytes + outBytes)
  const totalBytes = inBytes + outBytes
  const inPct = totalBytes > 0 ? Math.round((inBytes / totalBytes) * 100) : 50

  // Status badge
  const badgeCls =
    session.status === 'running'
      ? 'insp-badge insp-badge-running'
      : session.status === 'error'
        ? 'insp-badge insp-badge-error'
        : session.status === 'exited'
          ? 'insp-badge insp-badge-starting'
          : 'insp-badge insp-badge-stopped'

  const badgeLabel =
    session.status === 'running'
      ? 'Running'
      : session.status === 'error'
        ? 'Error'
        : session.status === 'exited'
          ? 'Exited'
          : 'Stopped'

  // Name editing
  const commitName = (): void => {
    const v = name.trim()
    if (v && v !== session.name) {
      rename(session.id, v)
      setName(v)
    } else {
      setName(session.name)
    }
  }

  // Description editing
  const commitDesc = (): void => {
    if (desc !== session.description) update(session.id, { description: desc })
  }

  // CWD editing
  const commitCwd = async (next: string): Promise<void> => {
    const v = next.trim()
    if (!v) { setCwd(session.cwd); setCwdError(null); return }
    if (v === session.cwd) { setCwdError(null); return }
    const check = await window.agentAPI.validateDir(v)
    if (!check.ok) { setCwdError(check.error ?? 'Invalid directory'); return }
    setCwdError(null)
    update(session.id, { cwd: v })
  }

  const browse = async (): Promise<void> => {
    const dir = await window.agentAPI.selectDirectory(cwd || undefined)
    if (!dir) return
    setCwd(dir)
    await commitCwd(dir)
  }

  const copyPath = (): void => {
    void navigator.clipboard.writeText(session.cwd)
  }

  return (
    <aside className="details-panel" style={{ width }}>
      <ResizeHandle side="left" onResize={onResize} />

      {/* ── Header: dot + editable name + pin + close ── */}
      <div className="insp-header">
        <StatusDot status={session.status} />
        <input
          className="details-name-input"
          value={name}
          spellCheck={false}
          title={session.name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') { setName(session.name); e.currentTarget.blur() }
          }}
        />
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={14} />
        </button>
        <button className="icon-btn icon-btn-danger" title="Collapse inspector">
          <CloseIcon size={14} />
        </button>
      </div>

      {/* ── Status badge + uptime ── */}
      <div className="insp-status-row">
        <span className={badgeCls}>{badgeLabel}</span>
        {(session.pid || uptimeStr) && (
          <span className="insp-uptime">
            {session.pid ? `PID ${session.pid}` : ''}
            {session.pid && uptimeStr ? ' · ' : ''}
            {uptimeStr ? `up ${uptimeStr}` : ''}
          </span>
        )}
      </div>

      {/* ── Contextual primary button (full-width) ── */}
      {isRunning ? (
        <button
          className="btn btn-primary btn-block insp-primary-btn"
          onClick={() => stop(session.id)}
        >
          <StopIcon size={14} /> Stop Session
        </button>
      ) : (
        <button
          className="btn btn-primary btn-block insp-primary-btn"
          onClick={() => start(session.id)}
        >
          <PlayIcon size={14} /> Start Session
        </button>
      )}

      {/* ── 2×2 action grid ── */}
      <div className="insp-action-grid">
        <button className="btn insp-action-btn" onClick={() => restart(session.id)}>
          <RestartIcon size={14} /> Restart
        </button>
        <button className="btn insp-action-btn" onClick={() => openCwd(session.id)}>
          <FolderIcon size={14} /> Open Dir
        </button>
        <button className="btn insp-action-btn" onClick={() => duplicate(session.id)}>
          <DuplicateIcon size={14} /> Duplicate
        </button>
        <button
          className="btn insp-action-btn insp-action-danger"
          onClick={() => requestRemove(session.id)}
        >
          <TrashIcon size={14} /> Delete
        </button>
      </div>

      {/* ── Details section ── */}
      <div className="insp-section">
        <span className="insp-section-label">Details</span>
        <dl className="details-grid">
          <div className="details-row">
            <dt>Command</dt>
            <dd><span className="insp-cmd-chip">{session.command}</span></dd>
          </div>
          <div className="details-row">
            <dt>Directory</dt>
            <dd className="insp-dir-row">
              <span className="insp-dir-text" title={session.cwd}>{session.cwd}</span>
              <button className="icon-btn insp-copy-btn" title="Copy path" onClick={copyPath}>
                <CopyIcon size={13} />
              </button>
            </dd>
          </div>
          <div className="details-row">
            <dt>Started</dt>
            <dd>{session.startedAt ? relativeTime(session.startedAt, now) : '—'}</dd>
          </div>
          <div className="details-row">
            <dt>Last active</dt>
            <dd>{relativeTime(lastOutputAt || session.lastActiveAt, now)}</dd>
          </div>
          {!!session.pid && (
            <div className="details-row">
              <dt>Process</dt>
              <dd className="mono">{session.pid}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* ── Tokens: in/out split bar + sparkline ── */}
      <div className="insp-section">
        <span className="insp-section-label">Tokens</span>
        <div className="insp-token-bar">
          <div className="insp-token-in" style={{ width: `${inPct}%` }} title={`${inTok} in`} />
          <div className="insp-token-out" style={{ width: `${100 - inPct}%` }} title={`${outTok} out`} />
        </div>
        <div className="insp-token-legend">
          <span className="insp-tok-in-label">{inTok} in</span>
          <span className="insp-tok-sep">/</span>
          <span className="insp-tok-out-label">{outTok} out</span>
          <span className="insp-tok-total">{totalTok} total</span>
        </div>
        <ActivityChart data={activity.history(session.id)} />
      </div>

      {/* ── Description + working directory ── */}
      <div className="insp-section insp-desc-section">
        <span className="insp-section-label">Description</span>
        <div className="details-fields">
          <label className="details-field">
            <textarea
              className="input"
              value={desc}
              placeholder="Add a description…"
              rows={3}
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
                onChange={(e) => { setCwd(e.target.value); if (cwdError) setCwdError(null) }}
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
      </div>
    </aside>
  )
}
