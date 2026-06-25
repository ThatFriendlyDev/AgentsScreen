import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { StatusDot } from '../../components/StatusDot'
import { PopMenu } from '../../components/PopMenu'
import { RenameInput } from '../../components/RenameInput'
import { ColorPicker } from '../sessions/ColorPicker'
import { TerminalMount } from './TerminalMount'
import {
  PlayIcon,
  StopIcon,
  RestartIcon,
  MaximizeIcon,
  MinimizeIcon,
  CloseIcon,
  PinIcon,
  DuplicateIcon,
  EraseIcon,
  CopyIcon,
  FolderIcon,
  TrashIcon,
  PencilIcon,
  SettingsIcon
} from '../../components/Icons'

/** A single workspace panel: title bar + live terminal (or a start placeholder). */
export function SessionPanel({
  session,
  showMaximize = true
}: {
  session: SessionMeta
  showMaximize?: boolean
}): React.JSX.Element {
  const focusedId = useStore((s) => s.focusedId)
  const maximizedId = useStore((s) => s.maximizedId)
  const renamingId = useStore((s) => s.renamingId)
  const started = useStore((s) => s.startedIds).has(session.id)

  const selectSession = useStore((s) => s.selectSession)
  const start = useStore((s) => s.start)
  const stop = useStore((s) => s.stop)
  const restart = useStore((s) => s.restart)
  const closePanel = useStore((s) => s.closePanel)
  const toggleMaximize = useStore((s) => s.toggleMaximize)
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
  const rename = useStore((s) => s.rename)
  const duplicate = useStore((s) => s.duplicate)
  const clearTerminal = useStore((s) => s.clearTerminal)
  const copyOutput = useStore((s) => s.copyOutput)
  const openCwd = useStore((s) => s.openCwd)
  const togglePin = useStore((s) => s.togglePin)
  const setColor = useStore((s) => s.setColor)
  const requestRemove = useStore((s) => s.requestRemove)

  const isFocused = focusedId === session.id
  const isMaximized = maximizedId === session.id
  const isRunning = session.status === 'running'
  const isRenaming = renamingId === session.id

  return (
    <div
      className={`panel ${isFocused ? 'focused' : ''}`}
      style={{ ['--accent' as string]: session.color }}
      onMouseDown={() => selectSession(session.id)}
    >
      <div className="panel-titlebar">
        <span className="panel-accent" />
        <StatusDot status={session.status} />
        {isRenaming ? (
          <RenameInput
            initial={session.name}
            onCommit={(n) => rename(session.id, n)}
            onCancel={() => setRenaming(null)}
          />
        ) : (
          <span
            className="panel-title"
            title={session.name}
            onDoubleClick={(e) => {
              e.stopPropagation()
              setRenaming(session.id)
            }}
          >
            {session.pinned && <PinIcon size={11} className="pin-mark" />}
            {session.name}
          </span>
        )}
        <span className="panel-cwd" title={session.cwd}>
          {session.cwd}
        </span>

        <div className="panel-actions" onMouseDown={(e) => e.stopPropagation()}>
          {isRunning ? (
            <button className="icon-btn" title="Stop" onClick={() => stop(session.id)}>
              <StopIcon size={14} />
            </button>
          ) : (
            <button className="icon-btn" title="Start" onClick={() => start(session.id)}>
              <PlayIcon size={14} />
            </button>
          )}
          <button className="icon-btn" title="Restart" onClick={() => restart(session.id)}>
            <RestartIcon size={14} />
          </button>
          {showMaximize && (
            <button
              className="icon-btn"
              title={isMaximized ? 'Restore' : 'Maximize'}
              onClick={() => toggleMaximize(session.id)}
            >
              {isMaximized ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
            </button>
          )}

          <PopMenu
            align="right"
            trigger={(toggle) => (
              <button className="icon-btn" title="More" onClick={toggle}>
                <span className="more-dots">⋯</span>
              </button>
            )}
          >
            {(close) => (
              <div className="menu-list">
                <button
                  className="menu-item"
                  onClick={() => {
                    setRenaming(session.id)
                    close()
                  }}
                >
                  <PencilIcon size={14} /> Rename
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    openEditSession(session.id)
                    close()
                  }}
                >
                  <SettingsIcon size={14} /> Edit…
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    duplicate(session.id)
                    close()
                  }}
                >
                  <DuplicateIcon size={14} /> Duplicate
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    togglePin(session.id)
                    close()
                  }}
                >
                  <PinIcon size={14} /> {session.pinned ? 'Unpin' : 'Pin'}
                </button>
                <div className="menu-sep" />
                <button
                  className="menu-item"
                  onClick={() => {
                    clearTerminal(session.id)
                    close()
                  }}
                >
                  <EraseIcon size={14} /> Clear terminal
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    copyOutput(session.id)
                    close()
                  }}
                >
                  <CopyIcon size={14} /> Copy output
                </button>
                <button
                  className="menu-item"
                  onClick={() => {
                    openCwd(session.id)
                    close()
                  }}
                >
                  <FolderIcon size={14} /> Open folder
                </button>
                <div className="menu-sep" />
                <div className="menu-label">Accent</div>
                <div className="menu-colors">
                  <ColorPicker value={session.color} onChange={(c) => setColor(session.id, c)} />
                </div>
                <div className="menu-sep" />
                <button
                  className="menu-item danger"
                  onClick={() => {
                    requestRemove(session.id)
                    close()
                  }}
                >
                  <TrashIcon size={14} /> Delete session
                </button>
              </div>
            )}
          </PopMenu>

          <button
            className="icon-btn"
            title="Remove from view"
            onClick={() => closePanel(session.id)}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      <div className="panel-body">
        {started ? (
          <TerminalMount sessionId={session.id} />
        ) : (
          <PanelPlaceholder session={session} onStart={() => start(session.id)} />
        )}
      </div>
    </div>
  )
}

function PanelPlaceholder({
  session,
  onStart
}: {
  session: SessionMeta
  onStart: () => void
}): React.JSX.Element {
  const isError = session.status === 'error'
  return (
    <div className="panel-placeholder">
      <div className={`placeholder-card ${isError ? 'placeholder-error' : ''}`}>
        <h3>
          {isError ? 'Could not start' : session.status === 'exited' ? 'Exited' : 'Stopped'}
        </h3>
        {isError && session.errorMessage ? (
          <p className="placeholder-message">{session.errorMessage}</p>
        ) : (
          <p className="placeholder-message">
            <code>{session.command}</code>
          </p>
        )}
        <button className="btn btn-primary btn-sm" onClick={onStart}>
          <PlayIcon size={14} /> <span>{isError ? 'Retry' : 'Start'}</span>
        </button>
      </div>
    </div>
  )
}
