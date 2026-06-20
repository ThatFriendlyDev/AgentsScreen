import { useStore } from '../state/store'
import type { LayoutMode } from '../types/workspace'
import {
  PlusIcon,
  SettingsIcon,
  GridIcon,
  FocusIcon,
  SplitIcon,
  OverviewIcon,
  SphereIcon,
  SearchIcon
} from './Icons'

type IconComponent = React.ComponentType<{ size?: number; className?: string }>

const MODES: { mode: LayoutMode; label: string; Icon: IconComponent }[] = [
  { mode: 'grid', label: 'Grid', Icon: GridIcon },
  { mode: 'focus', label: 'Focus', Icon: FocusIcon },
  { mode: 'split', label: 'Split', Icon: SplitIcon },
  { mode: 'overview', label: 'Overview', Icon: OverviewIcon },
  { mode: 'sphere', label: 'Sphere', Icon: SphereIcon }
]

/** Top toolbar: new session, layout mode switcher, search, sphere toggle, settings. */
export function Toolbar(): React.JSX.Element {
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  const openNewSession = useStore((s) => s.openNewSession)
  const openSettings = useStore((s) => s.openSettings)
  const sphereVisible = useStore((s) => s.sphereVisible)
  const toggleSphere = useStore((s) => s.toggleSphere)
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

      <div className="mode-switch" role="tablist" aria-label="Layout mode">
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

      <button
        className={`btn btn-icon ${sphereVisible ? 'active' : ''}`}
        onClick={toggleSphere}
        title="Toggle sphere overlay"
      >
        <SphereIcon />
      </button>
      <button className="btn btn-icon" onClick={openSettings} title="Settings (Ctrl+,)">
        <SettingsIcon />
      </button>
    </header>
  )
}
