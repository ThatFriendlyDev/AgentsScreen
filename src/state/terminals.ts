import { Terminal, type ITheme } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import type { Settings } from '../types/session'
import { activity } from './sessionActivity'

const THEME: ITheme = {
  background: '#0d0e16',
  foreground: '#c0caf5',
  cursor: '#c0caf5',
  cursorAccent: '#0d0e16',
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

interface Entry {
  term: Terminal
  fit: FitAddon
  search: SearchAddon
  /** DOM wrapper xterm is opened into; reparented between panels and the pool. */
  el: HTMLDivElement
}

/** A run of same-colored text in a preview line. */
export interface PreviewSeg {
  text: string
  color: string // '' = default foreground
}
export type PreviewLine = PreviewSeg[]

// Standard xterm 256-color palette (0-15 overridden with the theme's ANSI set).
const PALETTE256: string[] = (() => {
  const base = [
    '#15161e', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#a9b1d6',
    '#414868', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#c0caf5'
  ]
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  const out = base.slice()
  for (let i = 16; i < 232; i++) {
    const v = i - 16
    const r = Math.floor(v / 36)
    const g = Math.floor((v % 36) / 6)
    const b = v % 6
    const ch = (c: number) => (c === 0 ? 0 : 55 + c * 40)
    out[i] = `#${hex(ch(r))}${hex(ch(g))}${hex(ch(b))}`
  }
  for (let i = 232; i < 256; i++) {
    const g = 8 + (i - 232) * 10
    out[i] = `#${hex(g)}${hex(g)}${hex(g)}`
  }
  return out
})()

interface CellLike {
  getChars(): string
  getWidth(): number
  isFgDefault(): boolean
  isFgRGB(): boolean
  isFgPalette(): boolean
  getFgColor(): number
}

function cellColor(cell: CellLike): string {
  if (cell.isFgDefault()) return ''
  if (cell.isFgRGB()) return `#${cell.getFgColor().toString(16).padStart(6, '0')}`
  if (cell.isFgPalette()) return PALETTE256[cell.getFgColor()] ?? ''
  return ''
}

/**
 * Registry of live xterm.js instances, keyed by session id.
 *
 * The key design point for the multi-panel workspace: each terminal's DOM
 * element is created in plain JS (not by React) and is **reparented** between a
 * panel container and a hidden "pool". This lets a terminal move between layout
 * slots / modes without being recreated, so the process keeps running and
 * scrollback is preserved. PTY output that arrives before a terminal is created
 * is buffered and flushed on creation.
 */
class TerminalRegistry {
  private entries = new Map<string, Entry>()
  private pending = new Map<string, string[]>()
  private pool: HTMLElement | null = null

  /** Hidden container that holds detached terminals so they stay alive. */
  private getPool(): HTMLElement {
    if (!this.pool) {
      const div = document.createElement('div')
      div.setAttribute('aria-hidden', 'true')
      Object.assign(div.style, {
        position: 'absolute',
        left: '-99999px',
        top: '0',
        width: '800px',
        height: '600px',
        overflow: 'hidden',
        pointerEvents: 'none'
      })
      document.body.appendChild(div)
      this.pool = div
    }
    return this.pool
  }

  /** Create the xterm instance for a session once; return its DOM element. */
  ensure(id: string, settings: Settings): HTMLDivElement {
    const existing = this.entries.get(id)
    if (existing) return existing.el

    const el = document.createElement('div')
    el.className = 'xterm-wrapper'
    this.getPool().appendChild(el)

    const term = new Terminal({
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      scrollback: settings.scrollback,
      cursorBlink: settings.cursorBlink,
      allowProposedApi: true,
      theme: THEME
    })
    const fit = new FitAddon()
    const search = new SearchAddon()
    term.loadAddon(fit)
    term.loadAddon(search)
    term.loadAddon(new WebLinksAddon())
    term.open(el)

    // Keystrokes → PTY (and counted for the token estimate).
    term.onData((data) => {
      window.agentAPI.write(id, data)
      activity.recordInput(id, data.length)
    })

    // Terminal copy/paste without stealing Ctrl+C (which must reach the PTY as
    // SIGINT). Paste goes through xterm so bracketed-paste mode is honored.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyC') {
        const sel = term.getSelection()
        if (sel) void navigator.clipboard.writeText(sel)
        return false
      }
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyV') {
        void navigator.clipboard.readText().then((t) => {
          if (t) term.paste(t)
        })
        return false
      }
      return true
    })

    const entry: Entry = { term, fit, search, el }
    this.entries.set(id, entry)

    const buffered = this.pending.get(id)
    if (buffered) {
      for (const chunk of buffered) term.write(chunk)
      this.pending.delete(id)
    }
    return el
  }

  has(id: string): boolean {
    return this.entries.has(id)
  }

  /** Move the terminal element into a visible panel container and fit it. */
  attach(id: string, container: HTMLElement): void {
    const entry = this.entries.get(id)
    if (!entry) return
    if (entry.el.parentElement !== container) container.appendChild(entry.el)
  }

  /** Park the terminal element back in the hidden pool (keeps it alive). */
  detach(id: string): void {
    const entry = this.entries.get(id)
    if (!entry) return
    this.getPool().appendChild(entry.el)
  }

  /** Append a chunk to a session's pending buffer, capping its total size. */
  private pushPending(id: string, chunk: string): void {
    const buf = this.pending.get(id) ?? []
    buf.push(chunk)
    // Bound renderer memory for a session whose terminal never mounts.
    const MAX = 256 * 1024
    let total = 0
    for (const c of buf) total += c.length
    while (buf.length > 1 && total > MAX) total -= (buf.shift() as string).length
    this.pending.set(id, buf)
  }

  /** Route a chunk of PTY output to the matching terminal (buffer if not ready). */
  route(id: string, data: string): void {
    const entry = this.entries.get(id)
    if (entry) entry.term.write(data)
    else this.pushPending(id, data)
  }

  /** Write a styled system message; buffered until the terminal exists. */
  writeSystem(id: string, text: string): void {
    const chunk = `\r\n\x1b[2m${text}\x1b[0m\r\n`
    const entry = this.entries.get(id)
    if (entry) entry.term.write(chunk)
    else this.pushPending(id, chunk)
  }

  /** True while the terminal element is parked in the off-screen pool. */
  private isPooled(entry: Entry): boolean {
    return entry.el.parentElement === this.pool
  }

  /** Fit a terminal to its container; returns new dimensions or null if hidden. */
  fit(id: string): { cols: number; rows: number } | null {
    const entry = this.entries.get(id)
    // Never fit a parked terminal — the pool has a fixed 800x600 box that would
    // resize the real PTY to the wrong geometry.
    if (!entry || this.isPooled(entry) || entry.el.offsetParent === null) return null
    try {
      entry.fit.fit()
    } catch {
      return null
    }
    return { cols: entry.term.cols, rows: entry.term.rows }
  }

  focus(id: string): void {
    const entry = this.entries.get(id)
    // Don't steal focus into the off-screen pool.
    if (entry && !this.isPooled(entry)) entry.term.focus()
  }

  clear(id: string): void {
    this.entries.get(id)?.term.clear()
  }

  /** Whole scrollback as text, rejoining soft-wrapped rows into logical lines. */
  getText(id: string): string {
    const entry = this.entries.get(id)
    if (!entry) return ''
    const buffer = entry.term.buffer.active
    const logical: string[] = []
    let current = ''
    for (let i = 0; i < buffer.length; i++) {
      const line = buffer.getLine(i)
      const text = line ? line.translateToString(false) : ''
      if (i > 0 && line && line.isWrapped) current += text
      else {
        if (i > 0) logical.push(current)
        current = text
      }
    }
    logical.push(current)
    const trimmed = logical.map((l) => l.replace(/\s+$/, ''))
    while (trimmed.length && trimmed[trimmed.length - 1] === '') trimmed.pop()
    return trimmed.length ? trimmed.join('\n') + '\n' : ''
  }

  /**
   * Snapshot the last `maxRows` non-blank rows of a session's terminal as
   * colored segments, for a lightweight dashboard preview. Reads the
   * authoritative xterm buffer (correct size + TUI state) without resizing the
   * PTY. Returns null if the session has no terminal yet.
   */
  snapshot(id: string, maxRows: number): PreviewLine[] | null {
    const entry = this.entries.get(id)
    if (!entry) return null
    const buf = entry.term.buffer.active
    // Find the last non-blank row (scanning up from the bottom).
    let bottom = buf.length - 1
    while (bottom >= 0) {
      const line = buf.getLine(bottom)
      if (line && line.translateToString(true).trim() !== '') break
      bottom--
    }
    if (bottom < 0) return []
    const top = Math.max(0, bottom - maxRows + 1)
    const lines: PreviewLine[] = []
    for (let y = top; y <= bottom; y++) {
      const line = buf.getLine(y)
      lines.push(line ? this.lineToSegments(line) : [])
    }
    return lines
  }

  private lineToSegments(line: import('@xterm/xterm').IBufferLine): PreviewLine {
    const segs: PreviewLine = []
    let cur = ''
    let curColor = ''
    for (let x = 0; x < line.length; x++) {
      const cell = line.getCell(x)
      if (!cell || cell.getWidth() === 0) continue
      const ch = cell.getChars() || ' '
      const color = cellColor(cell)
      if (color !== curColor) {
        if (cur) segs.push({ text: cur, color: curColor })
        cur = ch
        curColor = color
      } else {
        cur += ch
      }
    }
    if (cur) segs.push({ text: cur, color: curColor })
    // Trim trailing whitespace.
    while (segs.length) {
      const last = segs[segs.length - 1]
      last.text = last.text.replace(/\s+$/, '')
      if (last.text === '') segs.pop()
      else break
    }
    return segs
  }

  applyOptions(id: string, settings: Settings): void {
    const entry = this.entries.get(id)
    if (!entry) return
    entry.term.options.fontSize = settings.fontSize
    entry.term.options.fontFamily = settings.fontFamily
    entry.term.options.scrollback = settings.scrollback
    entry.term.options.cursorBlink = settings.cursorBlink
  }

  applyOptionsAll(settings: Settings): void {
    for (const id of this.entries.keys()) this.applyOptions(id, settings)
  }

  /** Dispose a terminal entirely (called when a session is removed). */
  dispose(id: string): void {
    const entry = this.entries.get(id)
    if (entry) {
      try {
        entry.term.dispose()
      } catch {
        /* ignore */
      }
      entry.el.remove()
      this.entries.delete(id)
    }
    this.pending.delete(id)
  }
}

export const terminals = new TerminalRegistry()
