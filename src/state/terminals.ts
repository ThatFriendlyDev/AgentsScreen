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

  /**
   * Write a styled system message (e.g. "process exited") into a terminal.
   * Buffered like PTY output if the terminal has not registered yet, so notices
   * emitted during a startup race (or for ultra-short-lived processes) are not
   * lost — they flush in order when the pane mounts.
   */
  writeSystem(id: string, text: string): void {
    const chunk = `\r\n\x1b[2m${text}\x1b[0m\r\n`
    const entry = this.entries.get(id)
    if (entry) {
      entry.term.write(chunk)
    } else {
      const buf = this.pending.get(id) ?? []
      buf.push(chunk)
      this.pending.set(id, buf)
    }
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

  /**
   * Extract the full scrollback buffer as plain text (for "Copy Output").
   * Soft-wrapped rows (line.isWrapped) are re-joined into their original logical
   * line so a long line that the terminal wrapped is copied as one line, not
   * several.
   */
  getText(id: string): string {
    const entry = this.entries.get(id)
    if (!entry) return ''
    const buffer = entry.term.buffer.active
    const logical: string[] = []
    let current = ''
    for (let i = 0; i < buffer.length; i++) {
      const line = buffer.getLine(i)
      const text = line ? line.translateToString(false) : ''
      if (i > 0 && line && line.isWrapped) {
        current += text // continuation of the previous (soft-wrapped) row
      } else {
        if (i > 0) logical.push(current)
        current = text
      }
    }
    logical.push(current)
    const trimmed = logical.map((l) => l.replace(/\s+$/, ''))
    while (trimmed.length && trimmed[trimmed.length - 1] === '') trimmed.pop()
    return trimmed.length ? trimmed.join('\n') + '\n' : ''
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
