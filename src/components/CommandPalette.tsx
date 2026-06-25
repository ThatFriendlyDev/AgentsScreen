import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { SearchIcon } from './Icons'

interface Command {
  id: string
  label: string
  hint?: string
  category: 'session' | 'action' | 'view' | 'filter'
  run: () => void
}

/** Ctrl/Cmd+K command palette: fuzzy-filterable quick actions. */
export function CommandPalette(): React.JSX.Element {
  const close = useStore((s) => s.closePalette)
  const sessions = useStore((s) => s.sessions)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands: Command[] = useMemo(() => {
    const st = () => useStore.getState()

    const sessionCmds: Command[] = sessions.map((sess) => ({
      id: `session-${sess.id}`,
      label: sess.name,
      hint: sess.status,
      category: 'session' as const,
      run: () => st().selectSession(sess.id)
    }))

    const actionCmds: Command[] = [
      { id: 'new', label: 'New session', hint: 'Ctrl+N', category: 'action', run: () => st().openNewSession() },
      { id: 'next', label: 'Focus next session', hint: 'Ctrl+Tab', category: 'action', run: () => st().next() },
      { id: 'prev', label: 'Focus previous session', category: 'action', run: () => st().prev() },
      {
        id: 'stop',
        label: 'Stop focused session',
        category: 'action',
        run: () => {
          const f = st().focusedId
          if (f) st().stop(f)
        }
      },
      {
        id: 'restart',
        label: 'Restart focused session',
        category: 'action',
        run: () => {
          const f = st().focusedId
          if (f) st().restart(f)
        }
      },
      {
        id: 'duplicate',
        label: 'Duplicate focused session',
        category: 'action',
        run: () => {
          const f = st().focusedId
          if (f) st().duplicate(f)
        }
      },
      {
        id: 'open-dir',
        label: 'Open working directory',
        category: 'action',
        run: () => st().openCwd()
      },
      {
        id: 'copy-output',
        label: 'Copy terminal output',
        category: 'action',
        run: () => { void st().copyOutput() }
      },
      {
        id: 'toggle-logs',
        label: 'Toggle activity log',
        category: 'action',
        run: () => st().toggleLogs()
      },
      { id: 'settings', label: 'Open settings', hint: 'Ctrl+,', category: 'action', run: () => st().openSettings() }
    ]

    const viewCmds: Command[] = [
      { id: 'view-dashboard', label: 'Go to Dashboard', category: 'view', run: () => st().setMode('dashboard') },
      { id: 'view-grid', label: 'Go to Grid view', category: 'view', run: () => st().setMode('grid') },
      { id: 'view-focus', label: 'Go to Focus view', category: 'view', run: () => st().setMode('focus') },
      { id: 'view-split', label: 'Go to Split view', category: 'view', run: () => st().setMode('split') },
      { id: 'view-sphere', label: 'Go to Sphere view', category: 'view', run: () => st().setMode('sphere') },
      { id: 'view-logs', label: 'Go to Logs view', category: 'view', run: () => st().setMode('logs') }
    ]

    const filterCmds: Command[] = [
      {
        id: 'filter-running',
        label: 'Filter: running sessions',
        category: 'filter',
        run: () => {
          st().setFilter('running')
          st().setMode('dashboard')
        }
      },
      {
        id: 'filter-errored',
        label: 'Filter: errored sessions',
        category: 'filter',
        run: () => {
          st().setFilter('errored')
          st().setMode('dashboard')
        }
      }
    ]

    return [...sessionCmds, ...actionCmds, ...viewCmds, ...filterCmds]
  }, [sessions])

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

  const categoryLabel: Record<Command['category'], string> = {
    session: 'Sessions',
    action: 'Commands',
    view: 'Go to view',
    filter: 'Filters'
  }

  // Group filtered results by category for display
  const groups = useMemo(() => {
    const seen = new Set<string>()
    const result: { category: Command['category']; items: Command[] }[] = []
    for (const cmd of filtered) {
      if (!seen.has(cmd.category)) {
        seen.add(cmd.category)
        result.push({ category: cmd.category, items: [] })
      }
      result[result.length - 1].items.push(cmd)
    }
    return result
  }, [filtered])

  // Build flat index → cmd mapping so keyboard nav still works by flat index
  const flatFiltered = filtered

  const statusColor: Record<string, string> = {
    running: '#34d399',
    starting: '#fbbf24',
    error: '#fb7185',
    stopped: '#8b97b3',
    exited: '#8b97b3'
  }

  let globalIdx = -1

  return (
    <div className="palette-overlay" onMouseDown={close}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {/* Search input */}
        <div className="palette-search-row">
          <SearchIcon size={15} className="palette-search-icon" />
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Search sessions or run a command…"
            value={query}
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                close()
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(flatFiltered.length - 1, a + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(0, a - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                run(flatFiltered[active])
              }
            }}
          />
        </div>

        {/* Results */}
        <div className="palette-list">
          {flatFiltered.length === 0 ? (
            <div className="palette-empty">No matching commands or sessions</div>
          ) : (
            groups.map((group) => (
              <div key={group.category}>
                <div className="palette-category">{categoryLabel[group.category]}</div>
                {group.items.map((c) => {
                  globalIdx++
                  const myIdx = globalIdx
                  const isActive = myIdx === active
                  return (
                    <button
                      key={c.id}
                      className={`palette-item${isActive ? ' active' : ''}`}
                      onMouseEnter={() => setActive(myIdx)}
                      onClick={() => run(c)}
                    >
                      {c.category === 'session' ? (
                        <>
                          <span
                            className="palette-session-dot"
                            style={{ background: statusColor[c.hint ?? 'stopped'] ?? '#8b97b3' }}
                          />
                          <span className="palette-item-label">{c.label}</span>
                          <span className="palette-session-status">{c.hint}</span>
                        </>
                      ) : (
                        <>
                          <span className="palette-item-label">{c.label}</span>
                          {c.hint && <span className="palette-hint">{c.hint}</span>}
                        </>
                      )}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer hint */}
        <div className="palette-footer">
          <span><kbd className="palette-kbd">↑↓</kbd> navigate</span>
          <span><kbd className="palette-kbd">↵</kbd> run</span>
          <span><kbd className="palette-kbd">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}
