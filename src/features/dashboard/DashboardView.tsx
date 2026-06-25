import { useState } from 'react'
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import { activity, deriveActivity } from '../../state/sessionActivity'
import { SessionCard } from './SessionCard'
import { SessionFilters } from './SessionFilters'
import { projectName } from './format'
import { PlusIcon } from '../../components/Icons'

function pinnedFirstRecent(a: SessionMeta, b: SessionMeta): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  return Math.max(b.lastActiveAt, activity.lastOutputAt(b.id)) -
    Math.max(a.lastActiveAt, activity.lastOutputAt(a.id))
}

/** Mission Control: a dense grid of live, controllable session cards. */
export function DashboardView(): React.JSX.Element {
  const sessions = useStore((s) => s.sessions)
  const search = useStore((s) => s.search)
  const filter = useStore((s) => s.filter)
  const openNewSession = useStore((s) => s.openNewSession)
  // Recompute time-based filters (waiting) each second.
  useStore((s) => s.nowTick)
  const [grouped, setGrouped] = useState(false)

  const now = Date.now()
  const q = search.trim().toLowerCase()
  const list = sessions
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.command.toLowerCase().includes(q) ||
        s.cwd.toLowerCase().includes(q)
    )
    .filter((s) => {
      switch (filter) {
        case 'running':
          return s.status === 'running'
        case 'errored':
          return s.status === 'error'
        case 'pinned':
          return s.pinned
        case 'waiting':
          return deriveActivity(s, activity.lastOutputAt(s.id), now) === 'waiting'
        default:
          return true
      }
    })
    .slice()
    .sort(pinnedFirstRecent)

  const totalCount = sessions.length
  const runningCount = sessions.filter((s) => s.status === 'running').length

  return (
    <main className="workspace dashboard">
      <div className="dashboard-header">
        <div className="dashboard-title-row">
          <span className="dashboard-title">All sessions</span>
          <span className="dashboard-title-sep">·</span>
          <span className="dashboard-title-stat">{totalCount} total</span>
          <span className="dashboard-title-sep">·</span>
          <span className="dashboard-title-stat dashboard-title-running">{runningCount} running</span>
        </div>
        <SessionFilters />
        <div className="dashboard-header-right">
          <label className="group-toggle">
            <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
            <span>Group by project</span>
          </label>
          <button className="btn btn-primary btn-sm" onClick={openNewSession}>
            <PlusIcon size={14} /> <span>New</span>
          </button>
        </div>
      </div>

      <div className="dashboard-body">
        {sessions.length === 0 ? (
          <DashboardEmpty onNew={openNewSession} />
        ) : list.length === 0 ? (
          <div className="dashboard-empty">No sessions match the current filter.</div>
        ) : grouped ? (
          <GroupedCards list={list} />
        ) : (
          <div className="card-grid">
            {list.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

function GroupedCards({ list }: { list: SessionMeta[] }): React.JSX.Element {
  const groups = new Map<string, SessionMeta[]>()
  for (const s of list) {
    const key = projectName(s.cwd)
    const arr = groups.get(key) ?? []
    arr.push(s)
    groups.set(key, arr)
  }
  return (
    <>
      {[...groups.entries()].map(([project, items]) => (
        <section className="card-group" key={project}>
          <div className="card-group-head">
            <span className="card-group-name">{project}</span>
            <span className="card-group-count">{items.length}</span>
          </div>
          <div className="card-grid">
            {items.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

function DashboardEmpty({ onNew }: { onNew: () => void }): React.JSX.Element {
  return (
    <div className="dashboard-empty-state">
      <h1>No agent sessions yet</h1>
      <p>Create a Claude Code session to start monitoring it here in Mission Control.</p>
      <button className="btn btn-primary" onClick={onNew}>
        <PlusIcon /> <span>New session</span>
      </button>
    </div>
  )
}
