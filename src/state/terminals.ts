import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import type { Settings } from '../types/session'

interface TerminalEntry {
  term: Terminal
  fit: FitAddon
  search: SearchAddon
  el: HTMLElement
}

/**
 * Central registry of live xterm.js instances, keyed by session id.
 *
 * Terminals stay mounted for the life of a session (even when their tab is not
 * visible) so that scrollback and the running process are preserved while the
 * user switches between sessions. PTY output that arrives before a terminal is
 * registered (a brief startup race) is buffered and flushed on registration so
 * no output is lost.
 */
class TerminalRegistry {
  private entries = new Map<string, TerminalEntry>()
  private pending = new Map<string, string[]>()

  register(id: string, entry: TerminalEntry): void {
    this.entries.set(id, entry)
    const buffered = this.pending.get(id)
    if (buffered) {
      for (const chunk of buffered) entry.term.write(chunk)
      this.pending.delete(id)
    }
  }

  has(id: string): boolean {
    return this.entries.has(id)
  }

  /** Route a chunk of PTY output to the matching terminal (buffer if not ready). */
  route(id: string, data: string): void {
    const entry = this.entries.get(id)
    if (entry) {
      entry.term.write(data)
    } else {
      const buf = this.pending.get(id) ?? []
      buf.push(data)
      this.pending.set(id, buf)
    }
  }

  /** Write a styled system message (e.g. "process exited") into a terminal. */
  writeSystem(id: string, text: string): void {
    this.entries.get(id)?.term.write(`\r\n\x1b[2m${text}\x1b[0m\r\n`)
  }

  /** Re-fit a terminal to its container. No-op if the element is not visible. */
  fit(id: string): { cols: number; rows: number } | null {
    const entry = this.entries.get(id)
    if (!entry) return null
    // offsetParent is null when the element (or an ancestor) is display:none.
    if (entry.el.offsetParent === null) return null
    try {
      entry.fit.fit()
    } catch {
      return null
    }
    return { cols: entry.term.cols, rows: entry.term.rows }
  }

  focus(id: string): void {
    this.entries.get(id)?.term.focus()
  }

  clear(id: string): void {
    this.entries.get(id)?.term.clear()
  }

  hasSelection(id: string): boolean {
    return this.entries.get(id)?.term.hasSelection() ?? false
  }

  getSelection(id: string): string {
    return this.entries.get(id)?.term.getSelection() ?? ''
  }

  /** Extract the full scrollback buffer as plain text (for "Copy Output"). */
  getText(id: string): string {
    const entry = this.entries.get(id)
    if (!entry) return ''
    const buffer = entry.term.buffer.active
    const lines: string[] = []
    for (let i = 0; i < buffer.length; i++) {
      const line = buffer.getLine(i)
      lines.push(line ? line.translateToString(true) : '')
    }
    return lines.join('\n').replace(/\n+$/, '') + '\n'
  }

  /** Apply live setting changes (font, scrollback, cursor) to an instance. */
  applyOptions(id: string, settings: Settings): void {
    const entry = this.entries.get(id)
    if (!entry) return
    entry.term.options.fontSize = settings.fontSize
    entry.term.options.fontFamily = settings.fontFamily
    entry.term.options.scrollback = settings.scrollback
    entry.term.options.cursorBlink = settings.cursorBlink
  }

  /** Dispose a terminal and drop all references (called when a session is removed). */
  dispose(id: string): void {
    const entry = this.entries.get(id)
    if (entry) {
      try {
        entry.term.dispose()
      } catch {
        /* ignore */
      }
      this.entries.delete(id)
    }
    this.pending.delete(id)
  }
}

export const terminals = new TerminalRegistry()
