import { useStore } from '../../state/store'
import { FILTERS } from '../../types/workspace'
import { SearchIcon } from '../../components/Icons'

/** Filter chips + search used by the dashboard header. */
export function SessionFilters(): React.JSX.Element {
  const filter = useStore((s) => s.filter)
  const setFilter = useStore((s) => s.setFilter)
  const search = useStore((s) => s.search)
  const setSearch = useStore((s) => s.setSearch)

  return (
    <div className="filters-bar">
      <div className="filter-chips" role="tablist" aria-label="Filter sessions">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            className={`chip ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <label className="filters-search">
        <SearchIcon size={14} />
        <input
          className="search-input"
          value={search}
          placeholder="Search name, command, directory…"
          spellCheck={false}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
    </div>
  )
}
