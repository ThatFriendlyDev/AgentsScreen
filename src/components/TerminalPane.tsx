import { useEffect, useRef } from 'react'
import { Terminal, type ITheme } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { useStore } from '../state/store'
import { terminals } from '../state/terminals'

const THEME: ITheme = {
  background: '#16161e',
  foreground: '#c0caf5',
  cursor: '#c0caf5',
  cursorAccent: '#16161e',
  selectionBackground: '#283457',
  black: '#15161e',
  red: '#f7768e',
  green: '#9ece6a',
  yellow: '#e0af68',
  blue: '#7aa2f7',
  magenta: '#bb9af7',
  cyan: '#7dcfff',
  white: '#a9b1d6',
  brightBlack: '#414868',
  brightRed: '#f7768e',
  brightGreen: '#9ece6a',
  brightYellow: '#e0af68',
  brightBlue: '#7aa2f7',
  brightMagenta: '#bb9af7',
  brightCyan: '#7dcfff',
  brightWhite: '#c0caf5'
}

/** Push a fit + the resulting dimensions to the PTY in the main process. */
function fitAndResize(id: string): void {
  const dims = terminals.fit(id)
  if (dims) window.agentAPI.resize(id, dims.cols, dims.rows)
}

/**
 * Hosts a single xterm.js terminal bound to a session id. The instance is
 * created once and kept alive (registered in the terminal registry) regardless
 * of whether the tab is visible, so scrollback and the live process persist.
 */
export function TerminalPane({
  sessionId,
  active
}: {
  sessionId: string
  active: boolean
}): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const settings = useStore((s) => s.settings)

  // Create the terminal once per session id.
  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const current = useStore.getState().settings

    const term = new Terminal({
      fontSize: current.fontSize,
      fontFamily: current.fontFamily,
      scrollback: current.scrollback,
      cursorBlink: current.cursorBlink,
      allowProposedApi: true,
      theme: THEME
    })
    const fit = new FitAddon()
    const search = new SearchAddon()
    term.loadAddon(fit)
    term.loadAddon(search)
    term.loadAddon(new WebLinksAddon())
    term.open(el)

    // Forward keystrokes to the PTY.
    const onData = term.onData((data) => window.agentAPI.write(sessionId, data))

    // Terminal copy/paste: Ctrl+Shift+C copies the selection, Ctrl+Shift+V
    // pastes. Plain Ctrl+C is left to xterm so it sends SIGINT to the process.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyC') {
        const selection = term.getSelection()
        if (selection) void navigator.clipboard.writeText(selection)
        return false
      }
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyV') {
        // Paste via xterm so bracketed-paste mode is honored and newlines are
        // normalized — a multi-line paste is delivered as a block, not as a
        // sequence of submitted commands.
        void navigator.clipboard.readText().then((text) => {
          if (text) term.paste(text)
        })
        return false
      }
      return true
    })

    terminals.register(sessionId, { term, fit, search, el })

    // Keep the terminal sized to its container (handles window + layout resize).
    const ro = new ResizeObserver(() => fitAndResize(sessionId))
    ro.observe(el)

    // Initial fit/focus if this pane mounts while active.
    if (useStore.getState().activeId === sessionId) {
      requestAnimationFrame(() => {
        fitAndResize(sessionId)
        term.focus()
      })
    }

    return () => {
      ro.disconnect()
      onData.dispose()
      terminals.dispose(sessionId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  // Apply live setting changes without recreating the terminal.
  useEffect(() => {
    terminals.applyOptions(sessionId, settings)
    if (active) fitAndResize(sessionId)
  }, [sessionId, active, settings])

  // When this pane becomes the active one, re-fit (it may have been hidden) and
  // focus it for immediate typing.
  useEffect(() => {
    if (!active) return
    requestAnimationFrame(() => {
      fitAndResize(sessionId)
      terminals.focus(sessionId)
    })
  }, [active, sessionId])

  return (
    <div
      className="terminal-host"
      ref={hostRef}
      style={{ display: active ? 'block' : 'none' }}
    />
  )
}
