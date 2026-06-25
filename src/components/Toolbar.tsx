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
  SearchIcon,
  SidebarIcon
} from './Icons'

type IconComponent = React.ComponentType<{ size?: number; className?: string }>

const VIEWS: { mode: LayoutMode; label: string; Icon: IconComponent }[] = [
  { mode: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { mode: 'grid', label: 'Grid', Icon: GridIcon },
  { mode: 'focus', label: 'Focus', Icon: FocusIcon },
  { mode: 'split', label: 'Split', Icon: SplitIcon },
  { mode: 'sphere', label: 'Sphere', Icon: SphereIcon }
]

/** Top command bar: brand, new session, view switcher, search/command, logs, settings. */
export function Toolbar(): React.JSX.Element {
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  const sidebarOpen = useStore((s) => s.sidebarOpen)
  const toggleSidebar = useStore((s) => s.toggleSidebar)
  const openNewSession = useStore((s) => s.openNewSession)
  const openSettings = useStore((s) => s.openSettings)
  const openPalette = useStore((s) => s.openPalette)
  const logsOpen = useStore((s) => s.logsOpen)
  const toggleLogs = useStore((s) => s.toggleLogs)
  const search = useStore((s) => s.search)
  const setSearch = useStore((s) => s.setSearch)

  return (
    <header className="toolbar">
      <button
        className="icon-btn"
        title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        onClick={toggleSidebar}
      >
        <SidebarIcon size={17} />
      </button>

      <div className="tb-brand">
        <span className="tb-logo">›</span>
        <span className="tb-wordmark">
          <span className="tb-name">AgentScreens</span>
          <span className="tb-sub">COMMAND CENTER</span>
        </span>
      </div>

      <button className="btn btn-primary tb-new" onClick={openNewSession} title="New session (Ctrl+N)">
        <PlusIcon size={15} /> <span>New Session</span>
        <kbd className="kbd">Ctrl N</kbd>
      </button>

      <div className="tb-views" role="tablist" aria-label="View">
        {VIEWS.map(({ mode: m, label, Icon }) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={`tb-view ${mode === m ? 'active' : ''}`}
            onClick={() => setMode(m)}
            title={label}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="tb-search">
        <SearchIcon size={14} />
        <input
          className="tb-search-input"
          placeholder="Search sessions or run a command…"
          value={search}
          spellCheck={false}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="kbd-btn" onClick={openPalette} title="Command palette (Ctrl+K)">
          Ctrl K
        </button>
      </div>

      <div className="tb-spacer" />

      <button
        className={`icon-btn ${logsOpen ? 'tb-on' : ''}`}
        title="Activity log"
        onClick={toggleLogs}
      >
        <LogsIcon size={17} />
      </button>
      <button className="icon-btn" onClick={openSettings} title="Settings">
        <SettingsIcon size={17} />
      </button>
      <span className="tb-avatar" aria-hidden="true" />
    </header>
  )
}
