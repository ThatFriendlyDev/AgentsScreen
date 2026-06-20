import { useStore } from '../state/store'
import type { LayoutMode } from '../types/workspace'
import {
  PlusIcon,
  SettingsIcon,
  GridIcon,
  FocusIcon,
  SplitIcon,
  DashboardIcon,
  SphereIcon,
  LogsIcon,
  CommandIcon,
  SearchIcon
} from './Icons'

type IconComponent = React.ComponentType<{ size?: number; className?: string }>

const MODES: { mode: LayoutMode; label: string; Icon: IconComponent }[] = [
  { mode: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { mode: 'grid', label: 'Grid', Icon: GridIcon },
  { mode: 'focus', label: 'Focus', Icon: FocusIcon },
  { mode: 'split', label: 'Split', Icon: SplitIcon },
  { mode: 'sphere', label: 'Sphere', Icon: SphereIcon },
  { mode: 'logs', label: 'Logs', Icon: LogsIcon }
]

const COLS = [
  { n: 0, label: 'Auto' },
  { n: 2, label: '2' },
  { n: 3, label: '3' }
]

/** Top toolbar: new session, view switcher, grid columns, search, palette, settings. */
export function Toolbar(): React.JSX.Element {
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  const openNewSession = useStore((s) => s.openNewSession)
  const openSettings = useStore((s) => s.openSettings)
  const openPalette = useStore((s) => s.openPalette)
  const gridColumns = useStore((s) => s.gridColumns)
  const setGridColumns = useStore((s) => s.setGridColumns)
  const search = useStore((s) => s.search)
  const setSearch = useStore((s) => s.setSearch)

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="brand-dot" />
        <span className="brand-name">AgentScreens</span>
      </div>

      <button className="btn btn-primary" onClick={openNewSession} title="New session (Ctrl+N)">
        <PlusIcon /> <span>New</span>
      </button>

      <div className="mode-switch" role="tablist" aria-label="View">
        {MODES.map(({ mode: m, label, Icon }) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={`mode-btn ${mode === m ? 'active' : ''}`}
            onClick={() => setMode(m)}
            title={label}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {mode === 'grid' && (
        <div className="col-control" title="Grid columns">
          {COLS.map((c) => (
            <button
              key={c.n}
              className={`col-btn ${gridColumns === c.n ? 'active' : ''}`}
              onClick={() => setGridColumns(c.n)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <label className="toolbar-search">
        <SearchIcon size={14} />
        <input
          className="search-input"
          placeholder="Search sessions…"
          value={search}
          spellCheck={false}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      <div className="toolbar-spacer" />

      <button className="btn btn-icon" onClick={openPalette} title="Command palette (Ctrl+K)">
        <CommandIcon />
      </button>
      <button className="btn btn-icon" onClick={openSettings} title="Settings (Ctrl+,)">
        <SettingsIcon />
      </button>
    </header>
  )
}
