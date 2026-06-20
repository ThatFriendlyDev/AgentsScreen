import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'

interface Command {
  id: string
  label: string
  hint?: string
  run: () => void
}

/** Ctrl/Cmd+K command palette: fuzzy-filterable quick actions. */
export function CommandPalette(): React.JSX.Element {
  const close = useStore((s) => s.closePalette)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands: Command[] = useMemo(() => {
    const st = () => useStore.getState()
    return [
      { id: 'new', label: 'New session', hint: 'Ctrl+N', run: () => st().openNewSession() },
      { id: 'next', label: 'Focus next session', hint: 'Ctrl+Tab', run: () => st().next() },
      { id: 'prev', label: 'Focus previous session', run: () => st().prev() },
      {
        id: 'stop',
        label: 'Stop focused session',
        run: () => {
          const f = st().focusedId
          if (f) st().stop(f)
        }
      },
      {
        id: 'restart',
        label: 'Restart focused session',
        run: () => {
          const f = st().focusedId
          if (f) st().restart(f)
        }
      },
      {
        id: 'duplicate',
        label: 'Duplicate focused session',
        run: () => {
          const f = st().focusedId
          if (f) st().duplicate(f)
        }
      },
      { id: 'view-dashboard', label: 'View: Dashboard', run: () => st().setMode('dashboard') },
      { id: 'view-grid', label: 'View: Grid', run: () => st().setMode('grid') },
      { id: 'view-focus', label: 'View: Focus', run: () => st().setMode('focus') },
      { id: 'view-split', label: 'View: Split', run: () => st().setMode('split') },
      { id: 'view-logs', label: 'View: Logs', run: () => st().setMode('logs') },
      {
        id: 'filter-running',
        label: 'Filter: running sessions',
        run: () => {
          st().setFilter('running')
          st().setMode('dashboard')
        }
      },
      {
        id: 'filter-errored',
        label: 'Filter: errored sessions',
        run: () => {
          st().setFilter('errored')
          st().setMode('dashboard')
        }
      },
      { id: 'settings', label: 'Open settings', hint: 'Ctrl+,', run: () => st().openSettings() }
    ]
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => c.label.toLowerCase().includes(q))
  }, [query, commands])

  useEffect(() => {
    setActive(0)
  }, [query])

  const run = (c?: Command) => {
    if (!c) return
    c.run()
    close()
  }

  return (
    <div className="palette-overlay" onMouseDown={close}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Type a command…"
          value={query}
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              close()
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(filtered.length - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              run(filtered[active])
            }
          }}
        />
        <div className="palette-list">
          {filtered.length === 0 ? (
            <div className="palette-empty">No matching commands</div>
          ) : (
            filtered.map((c, i) => (
              <button
                key={c.id}
                className={`palette-item ${i === active ? 'active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => run(c)}
              >
                <span>{c.label}</span>
                {c.hint && <span className="palette-hint">{c.hint}</span>}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
