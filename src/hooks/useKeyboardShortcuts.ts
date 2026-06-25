import { useEffect } from 'react'
import { useStore } from '../state/store'

/**
 * Global keyboard shortcuts handled in the renderer (capture phase, so they fire
 * even while a terminal is focused and never reach the PTY). New/Close
 * (Ctrl+N / Ctrl+W) are handled by the native menu accelerators instead.
 *
 * - Ctrl/Cmd+Tab / +Shift+Tab → next / previous session
 * - Ctrl/Cmd+Shift+G / F / O   → grid / focus / dashboard view
 * - Ctrl/Cmd+1..9              → focus workspace slot
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Esc closes the logs drawer (lower priority than modals/palette which
      // call stopPropagation in their own capture listeners).
      if (e.key === 'Escape') {
        const s = useStore.getState()
        if (s.logsOpen && !s.paletteOpen && !s.newSessionOpen && !s.settingsOpen && !s.editSessionId && !s.confirm) {
          e.preventDefault()
          s.closeLogs()
          return
        }
      }

      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      const s = useStore.getState()

      // Command palette (Ctrl/Cmd+K) toggles, unless a form modal is open.
      if (e.code === 'KeyK' && !e.shiftKey) {
        if (s.newSessionOpen || s.settingsOpen || s.renamingId) return
        e.preventDefault()
        e.stopPropagation()
        if (s.paletteOpen) s.closePalette()
        else s.openPalette()
        return
      }

      if (s.newSessionOpen || s.settingsOpen || s.renamingId || s.paletteOpen || s.confirm) return

      if (e.key === 'Tab' || e.code === 'Tab') {
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) s.prev()
        else s.next()
        return
      }

      if (e.shiftKey) {
        if (e.code === 'KeyG') {
          e.preventDefault()
          e.stopPropagation()
          s.setMode('grid')
        } else if (e.code === 'KeyF') {
          e.preventDefault()
          e.stopPropagation()
          s.setMode('focus')
        } else if (e.code === 'KeyO') {
          e.preventDefault()
          e.stopPropagation()
          s.setMode('dashboard')
        }
        return
      }

      if (e.code.startsWith('Digit')) {
        const n = Number(e.code.slice(5))
        if (n >= 1 && n <= 9) {
          e.preventDefault()
          e.stopPropagation()
          s.focusSlot(n - 1)
        }
      }
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [])
}
