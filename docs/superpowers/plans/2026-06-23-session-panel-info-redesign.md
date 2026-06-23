# Session Panel Info Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the live terminal preview on non-selected (orbit) Sphere panels with a calm name/status/description/directory summary whose color encodes a 4-state status, and add a per-session description editable via the New and a new Edit modal.

**Architecture:** Add a `description` field to the session data model (renderer types + main-process `SessionManager`). Extract the shared form body of the New Session modal into `SessionFormFields`, reused by a new `EditSessionModal` opened from existing context menus via a `editSessionId` store flag. Rewrite the orbit branch of `SpherePanel` to render a static info block and drive its `--accent` CSS variable from a `panelState()` → color mapping.

**Tech Stack:** Electron 31, React 18 + Zustand, TypeScript (strict), electron-vite. No unit-test runner — see Verification model below.

## Global Constraints

- TypeScript is strict with `noUnusedLocals` / `noUnusedParameters`. Every task must end with a clean `npm run typecheck` (the only static gate). Never leave an unused import/param/local.
- Shared types in `src/types/` must stay free of DOM/Node-only APIs (imported by both the node and web TS projects).
- The renderer never touches node-pty/fs/shell; all session mutation goes through `window.agentAPI` → `ipcMain` → `SessionManager`. Do not add new IPC channels — `createSession`/`updateSession` already pass the input/patch objects through unchanged.
- Description is capped at **280 characters**, enforced in one helper (`clampDescription`) in `session-manager.ts`.
- 4-state color mapping (exact): running→`var(--green)` (folds in `active`,`starting`), waiting→`var(--amber)`, idle→`var(--blue)`, stopped→`var(--text-dim)` (folds in `stopped`,`exited`,`error`).

### Verification model (read before starting)

This codebase has **no unit-test runner**. The per-task gate is `npm run typecheck`. The final UI task additionally runs `npm run build` then the Sphere smoke script. Where a task changes behavior, a manual check is listed. Do not invent a Jest/Vitest harness — follow this model.

---

### Task 1: Add `description` to the data model and main process

**Files:**
- Modify: `src/types/session.ts`
- Modify: `electron/main/session-manager.ts`

**Interfaces:**
- Produces: `SessionMeta.description: string`; `CreateSessionInput.description?: string`; `UpdateSessionPatch.description?: string`. A persisted/created/updated session always carries a trimmed, ≤280-char `description` (default `''`).

- [ ] **Step 1: Add the field to the three shared shapes**

In `src/types/session.ts`, add to `SessionMeta` (right after the `name` field, line ~14):

```ts
  name: string
  /** Optional human-written description, shown on the session's Sphere panel. */
  description: string
```

Add to `CreateSessionInput` (after its `name?` field):

```ts
  name?: string
  description?: string
```

Add to `UpdateSessionPatch` (after its `name?` field):

```ts
  name?: string
  description?: string
```

- [ ] **Step 2: Add the clamp helper in the manager**

In `electron/main/session-manager.ts`, near the other top-level helpers (e.g. just above the `SessionManager` class), add:

```ts
const MAX_DESCRIPTION = 280

/** Coerce arbitrary input into a trimmed, length-capped description string. */
function clampDescription(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().slice(0, MAX_DESCRIPTION) : ''
}
```

- [ ] **Step 3: Populate `description` in load / create / update / duplicate**

In `load()` (the `const meta: SessionMeta = { ... }` built from `raw`, ~line 110), add after the `name` line:

```ts
        name: (raw.name ?? '').trim() || deriveName(command),
        description: clampDescription(raw.description),
```

In `create()` (the `const meta: SessionMeta = { ... }`, ~line 141), add after the `name` line:

```ts
      name: (input.name ?? '').trim() || deriveName(command),
      description: clampDescription(input.description),
```

In `update()` (~line 328), add after the `name` assignment line:

```ts
    if (typeof patch.name === 'string' && patch.name.trim()) m.name = patch.name.trim()
    if (typeof patch.description === 'string') m.description = clampDescription(patch.description)
```

In `duplicate()` (~line 312), carry the description into the copy's create input (after `name:`):

```ts
      name: `${src.name} copy`,
      description: src.description,
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS (no errors). If it complains that `description` is missing somewhere, you missed a construction site of `SessionMeta` — every object literal typed as `SessionMeta` now needs the field.

- [ ] **Step 5: Commit**

```bash
git add src/types/session.ts electron/main/session-manager.ts
git commit -m "feat: add per-session description to data model and SessionManager"
```

---

### Task 2: Extract `SessionFormFields` and adopt it in the New Session modal

**Files:**
- Create: `src/features/sessions/SessionFormFields.tsx`
- Modify: `src/features/sessions/NewSessionModal.tsx`

**Interfaces:**
- Consumes: nothing new from Task 1 at the type level (the description textarea writes into local state; `createSession` already accepts `description?` from Task 1).
- Produces: `SessionFormState` (`{ name, description, command, cwd, color, envRows: EnvRow[] }`), `EnvRow` (`{ key, value }`), `envFromRows(rows): Record<string,string>`, and `<SessionFormFields value onChange autoFocusName? />`.

- [ ] **Step 1: Create the shared field block**

Create `src/features/sessions/SessionFormFields.tsx`:

```tsx
import { ColorPicker } from './ColorPicker'
import { PlusIcon, TrashIcon, FolderIcon } from '../../components/Icons'

export interface EnvRow {
  key: string
  value: string
}

export interface SessionFormState {
  name: string
  description: string
  command: string
  cwd: string
  color: string
  envRows: EnvRow[]
}

/** Build a clean env record from the form's key/value rows (blank keys dropped). */
export function envFromRows(rows: EnvRow[]): Record<string, string> {
  const env: Record<string, string> = {}
  for (const row of rows) {
    const key = row.key.trim()
    if (key) env[key] = row.value
  }
  return env
}

/** Shared field block for the New and Edit session modals (controlled). */
export function SessionFormFields({
  value,
  onChange,
  autoFocusName = true
}: {
  value: SessionFormState
  onChange: (patch: Partial<SessionFormState>) => void
  autoFocusName?: boolean
}): React.JSX.Element {
  const browse = async () => {
    const dir = await window.agentAPI.selectDirectory(value.cwd || undefined)
    if (dir) onChange({ cwd: dir })
  }
  const setRow = (i: number, patch: Partial<EnvRow>) =>
    onChange({ envRows: value.envRows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) })
  const addRow = () => onChange({ envRows: [...value.envRows, { key: '', value: '' }] })
  const removeRow = (i: number) =>
    onChange({
      envRows:
        value.envRows.length === 1
          ? [{ key: '', value: '' }]
          : value.envRows.filter((_, idx) => idx !== i)
    })

  return (
    <>
      <label className="field">
        <span className="field-label">Session name</span>
        <input
          className="input"
          value={value.name}
          placeholder="Optional — defaults to the command name"
          autoFocus={autoFocusName}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field-label">Description</span>
        <textarea
          className="input"
          value={value.description}
          placeholder="Optional — shown on the session's Sphere panel"
          rows={2}
          maxLength={280}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field-label">Command</span>
        <input
          className="input"
          value={value.command}
          placeholder="claude"
          spellCheck={false}
          onChange={(e) => onChange({ command: e.target.value })}
        />
        <span className="field-hint">
          e.g. <code>claude</code>, <code>claude --dangerously-skip-permissions</code>
        </span>
      </label>

      <label className="field">
        <span className="field-label">Working directory</span>
        <div className="field-row">
          <input
            className="input"
            value={value.cwd}
            placeholder="Defaults to your home directory"
            spellCheck={false}
            onChange={(e) => onChange({ cwd: e.target.value })}
          />
          <button type="button" className="btn" onClick={browse}>
            <FolderIcon /> <span>Browse</span>
          </button>
        </div>
      </label>

      <div className="field">
        <span className="field-label">Accent color</span>
        <ColorPicker value={value.color} onChange={(c) => onChange({ color: c })} />
      </div>

      <div className="field">
        <span className="field-label">Environment variables</span>
        <div className="env-list">
          {value.envRows.map((row, i) => (
            <div className="env-row" key={i}>
              <input
                className="input"
                value={row.key}
                placeholder="KEY"
                spellCheck={false}
                onChange={(e) => setRow(i, { key: e.target.value })}
              />
              <span className="env-eq">=</span>
              <input
                className="input"
                value={row.value}
                placeholder="value"
                spellCheck={false}
                onChange={(e) => setRow(i, { value: e.target.value })}
              />
              <button
                type="button"
                className="icon-btn"
                title="Remove"
                onClick={() => removeRow(i)}
              >
                <TrashIcon size={14} />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-sm" onClick={addRow}>
          <PlusIcon size={14} /> <span>Add variable</span>
        </button>
      </div>
    </>
  )
}
```

- [ ] **Step 2: Rewrite `NewSessionModal` to use the shared block**

Replace the entire contents of `src/features/sessions/NewSessionModal.tsx` with:

```tsx
import { useState } from 'react'
import { useStore, type LayoutTarget } from '../../state/store'
import { Modal } from '../../components/Modal'
import { ACCENT_COLORS } from '../../types/session'
import { SessionFormFields, envFromRows, type SessionFormState } from './SessionFormFields'

const TARGETS: { value: LayoutTarget; label: string }[] = [
  { value: 'current', label: 'Open in current view' },
  { value: 'grid', label: 'Add to workspace' },
  { value: 'background', label: 'Background only' }
]

/** Modal for configuring and starting a new agent session. */
export function NewSessionModal(): React.JSX.Element {
  const settings = useStore((s) => s.settings)
  const sessionCount = useStore((s) => s.sessions.length)
  const closeNewSession = useStore((s) => s.closeNewSession)
  const createSession = useStore((s) => s.createSession)

  const [form, setForm] = useState<SessionFormState>({
    name: '',
    description: '',
    command: settings.defaultCommand || 'claude',
    cwd: settings.defaultCwd || '',
    color: ACCENT_COLORS[sessionCount % ACCENT_COLORS.length],
    envRows: [{ key: '', value: '' }]
  })
  const [autoStart, setAutoStart] = useState(true)
  const [target, setTarget] = useState<LayoutTarget>('current')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (p: Partial<SessionFormState>) => setForm((f) => ({ ...f, ...p }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmedCommand = form.command.trim()
    if (!trimmedCommand) {
      setError('Command is required.')
      return
    }
    if (form.cwd.trim()) {
      const check = await window.agentAPI.validateDir(form.cwd.trim())
      if (!check.ok) {
        setError(check.error ?? 'Invalid working directory.')
        return
      }
    }
    setBusy(true)
    await createSession(
      {
        name: form.name.trim() || undefined,
        description: form.description.trim() || undefined,
        command: trimmedCommand,
        cwd: form.cwd.trim() || undefined,
        env: envFromRows(form.envRows),
        autoStart,
        color: form.color
      },
      target
    )
    setBusy(false)
    // Store closes the modal on success.
  }

  return (
    <Modal
      title="New session"
      onClose={closeNewSession}
      footer={
        <>
          <button className="btn" onClick={closeNewSession} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? 'Creating…' : 'Create session'}
          </button>
        </>
      }
    >
      <form className="form" onSubmit={submit}>
        <SessionFormFields value={form} onChange={patch} />

        <label className="field">
          <span className="field-label">Open as</span>
          <select
            className="input"
            value={target}
            onChange={(e) => setTarget(e.target.value as LayoutTarget)}
          >
            {TARGETS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          <span>Start immediately</span>
        </label>

        {error && <div className="form-error">{error}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
```

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Confirms the New modal compiles against the extracted component and the new `description` create field.)

- [ ] **Step 4: Commit**

```bash
git add src/features/sessions/SessionFormFields.tsx src/features/sessions/NewSessionModal.tsx
git commit -m "refactor: extract SessionFormFields; add description to New Session modal"
```

---

### Task 3: Add `editSessionId` store state and the Edit Session modal

**Files:**
- Modify: `src/state/store.ts`
- Create: `src/features/sessions/EditSessionModal.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `SessionFormFields`, `envFromRows`, `SessionFormState` (Task 2); `store.update(id, patch)` (existing); `UpdateSessionPatch.description` (Task 1).
- Produces: store fields `editSessionId: string | null`, `openEditSession(id: string): void`, `closeEditSession(): void`; component `EditSessionModal`.

- [ ] **Step 1: Add store state, interface members, and actions**

In `src/state/store.ts`, in the UI state block (near line 43–46) add:

```ts
  newSessionOpen: boolean
  editSessionId: string | null
  settingsOpen: boolean
```

In the UI actions section of the store interface (near `openNewSession`, line ~92) add:

```ts
  openNewSession(): void
  closeNewSession(): void
  openEditSession(id: string): void
  closeEditSession(): void
```

In the initial state object (near line 210 where `newSessionOpen: false`) add:

```ts
  newSessionOpen: false,
  editSessionId: null,
  settingsOpen: false,
```

In the UI actions implementation (right after `closeNewSession`, line ~548) add:

```ts
  closeNewSession() {
    set({ newSessionOpen: false })
  },
  openEditSession(id) {
    set({ editSessionId: id, paletteOpen: false })
  },
  closeEditSession() {
    set({ editSessionId: null })
  },
```

- [ ] **Step 2: Create the Edit Session modal**

Create `src/features/sessions/EditSessionModal.tsx`:

```tsx
import { useState } from 'react'
import { useStore } from '../../state/store'
import { Modal } from '../../components/Modal'
import { SessionFormFields, envFromRows, type SessionFormState } from './SessionFormFields'

/** Modal for editing an existing session's configuration. Mounted keyed by id. */
export function EditSessionModal(): React.JSX.Element {
  const editSessionId = useStore((s) => s.editSessionId)
  const session = useStore((s) => s.sessions.find((x) => x.id === editSessionId))
  const closeEditSession = useStore((s) => s.closeEditSession)
  const update = useStore((s) => s.update)

  const [form, setForm] = useState<SessionFormState>(() => ({
    name: session?.name ?? '',
    description: session?.description ?? '',
    command: session?.command ?? '',
    cwd: session?.cwd ?? '',
    color: session?.color ?? '',
    envRows: session
      ? [
          ...Object.entries(session.env).map(([key, value]) => ({ key, value })),
          { key: '', value: '' }
        ]
      : [{ key: '', value: '' }]
  }))
  const [autoStart, setAutoStart] = useState(session?.autoStart ?? false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!session) return <></>

  const patch = (p: Partial<SessionFormState>) => setForm((f) => ({ ...f, ...p }))

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmedCommand = form.command.trim()
    if (!trimmedCommand) {
      setError('Command is required.')
      return
    }
    if (form.cwd.trim()) {
      const check = await window.agentAPI.validateDir(form.cwd.trim())
      if (!check.ok) {
        setError(check.error ?? 'Invalid working directory.')
        return
      }
    }
    setBusy(true)
    await update(session.id, {
      name: form.name.trim() || undefined,
      description: form.description.trim(),
      command: trimmedCommand,
      cwd: form.cwd.trim(),
      env: envFromRows(form.envRows),
      autoStart,
      color: form.color
    })
    setBusy(false)
    closeEditSession()
  }

  return (
    <Modal
      title="Edit session"
      onClose={closeEditSession}
      footer={
        <>
          <button className="btn" onClick={closeEditSession} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form className="form" onSubmit={save}>
        <SessionFormFields value={form} onChange={patch} />

        <label className="field-check">
          <input
            type="checkbox"
            checked={autoStart}
            onChange={(e) => setAutoStart(e.target.checked)}
          />
          <span>Start automatically at app launch</span>
        </label>

        {error && <div className="form-error">{error}</div>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
```

- [ ] **Step 3: Mount the modal and extend the accelerator guard in App.tsx**

In `src/App.tsx`, add the import next to the other modal imports (line ~10):

```tsx
import { NewSessionModal } from './features/sessions/NewSessionModal'
import { EditSessionModal } from './features/sessions/EditSessionModal'
import { SettingsModal } from './features/sessions/SettingsModal'
```

Add the selector next to the other modal selectors (line ~16):

```tsx
  const newSessionOpen = useStore((s) => s.newSessionOpen)
  const editSessionId = useStore((s) => s.editSessionId)
  const settingsOpen = useStore((s) => s.settingsOpen)
```

Render it next to the other modals (line ~64). The `key` forces a fresh form when switching sessions:

```tsx
      {newSessionOpen && <NewSessionModal />}
      {editSessionId && <EditSessionModal key={editSessionId} />}
      {settingsOpen && <SettingsModal />}
```

Extend the modal guard (line ~90) so accelerators don't fire while editing:

```tsx
  if ((s.newSessionOpen || s.editSessionId || s.settingsOpen || s.renamingId) && MODAL_GUARDED.has(action)) return
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/state/store.ts src/features/sessions/EditSessionModal.tsx src/App.tsx
git commit -m "feat: add Edit Session modal and editSessionId store state"
```

---

### Task 4: Add the "Edit…" item to the session context menus

**Files:**
- Modify: `src/features/dashboard/SessionCard.tsx`
- Modify: `src/features/workspace/SessionPanel.tsx`
- Modify: `src/features/sessions/Sidebar.tsx`

**Interfaces:**
- Consumes: `store.openEditSession(id)` (Task 3); `SettingsIcon` from `../../components/Icons`.

- [ ] **Step 1: Dashboard card menu**

In `src/features/dashboard/SessionCard.tsx`, add `SettingsIcon` to the icon import block (the `from '../../components/Icons'` list):

```tsx
  PencilIcon,
  SettingsIcon
```

Add the store action next to the other `useStore` selectors (near line 42):

```tsx
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
```

Add the menu item directly after the "Rename" `MenuItem` (line ~104):

```tsx
                <MenuItem icon={<PencilIcon size={14} />} label="Rename" onClick={() => { setRenaming(session.id); close() }} />
                <MenuItem icon={<SettingsIcon size={14} />} label="Edit…" onClick={() => { openEditSession(session.id); close() }} />
```

- [ ] **Step 2: Workspace panel menu**

In `src/features/workspace/SessionPanel.tsx`, add `SettingsIcon` to the `../../components/Icons` import list. Add the selector near the other `useStore` selectors (near line 43):

```tsx
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
```

Add the menu button directly after the "Rename" button block (the one ending at line ~131, before the "Duplicate" button):

```tsx
                <button
                  className="menu-item"
                  onClick={() => {
                    openEditSession(session.id)
                    close()
                  }}
                >
                  <SettingsIcon size={14} /> Edit…
                </button>
```

- [ ] **Step 3: Sidebar menu**

The Sidebar's menu lives in the `SessionContextMenu` component (around line 258), which has its own `run(fn)` helper and its own `useStore` selectors. Add `SettingsIcon` to the `../../components/Icons` import at the top of `src/features/sessions/Sidebar.tsx`.

Add the selector to `SessionContextMenu` (next to its `setRenaming` selector, ~line 274):

```tsx
  const setRenaming = useStore((s) => s.setRenaming)
  const openEditSession = useStore((s) => s.openEditSession)
```

Insert the Edit item immediately after the Rename button (~line 303), matching the file's `run()` idiom:

```tsx
        <button className="menu-item" onClick={() => run(() => setRenaming(session.id))}>
          <PencilIcon size={14} /> Rename
        </button>
        <button className="menu-item" onClick={() => run(() => openEditSession(session.id))}>
          <SettingsIcon size={14} /> Edit…
        </button>
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Watch for an unused `SettingsIcon` import if you missed wiring a button — the strict config will flag it.)

- [ ] **Step 5: Commit**

```bash
git add src/features/dashboard/SessionCard.tsx src/features/workspace/SessionPanel.tsx src/features/sessions/Sidebar.tsx
git commit -m "feat: add Edit… item to session context menus"
```

---

### Task 5: Redesign the orbit Sphere panel with state colors

**Files:**
- Modify: `src/features/sphere/SpherePanel.tsx`
- Modify: `src/styles/sphere.css`

**Interfaces:**
- Consumes: `SessionMeta.description` (Task 1); existing `useSessionActivity`, `shortCwd`, `badgeFor`, `SphereHero`, `ACTIVITY_META`.
- Produces: a `panelState(session, state)` mapping and the orbit info layout. `SpherePanel`'s public props become `{ session: SessionMeta; center?: boolean }` (the `live` prop is removed — its only caller, `SessionNode.tsx:78`, never passed it).

- [ ] **Step 1: Rewrite `SpherePanel.tsx`**

Replace the entire contents of `src/features/sphere/SpherePanel.tsx` with:

```tsx
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { useStore } from '../../state/store'
import { activity, ACTIVITY_META } from '../../state/sessionActivity'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { ActivityChart } from './ActivityChart'
import { relativeTime, shortCwd, shortDuration, tokenEstimate } from '../dashboard/format'

function badgeFor(session: SessionMeta, state: ActivityState): string {
  if (session.status === 'error') return 'ERROR'
  if (session.status === 'exited') return 'EXITED'
  if (session.status === 'stopped') return 'STOPPED'
  if (state === 'waiting') return 'WAITING'
  if (state === 'idle') return 'IDLE'
  return 'ACTIVE'
}

/** The four meaningful states shown on non-selected (orbit) panels. */
type PanelState = 'running' | 'waiting' | 'idle' | 'stopped'

/** Collapse the app's internal activity states into the four panel states. */
function panelState(session: SessionMeta, state: ActivityState): PanelState {
  if (session.status !== 'running') return 'stopped' // covers stopped / exited / error
  if (state === 'waiting') return 'waiting'
  if (state === 'idle') return 'idle'
  return 'running' // covers active + starting
}

const STATE_COLOR: Record<PanelState, string> = {
  running: 'var(--green)',
  waiting: 'var(--amber)',
  idle: 'var(--blue)',
  stopped: 'var(--text-dim)'
}

const STATE_LABEL: Record<PanelState, string> = {
  running: 'Running',
  waiting: 'Waiting for input',
  idle: 'Idle',
  stopped: 'Stopped'
}

/**
 * The DOM content for a floating sphere card — rendered inside a drei <Html>
 * placed in the 3D scene. `data-session-id` lets the scene resolve clicks.
 *
 * The center (selected) panel keeps a glanceable status hero and the session's
 * accent color. Non-selected (orbit) panels show a calm name/status/description/
 * directory summary, and their color encodes status (running/waiting/idle/stopped).
 */
export function SpherePanel({
  session,
  center = false
}: {
  session: SessionMeta
  center?: boolean
}): React.JSX.Element {
  const { state, lastOutputAt } = useSessionActivity(session)

  if (center) {
    const badge = badgeFor(session, state)
    return (
      <div
        data-session-id={session.id}
        className={`sphere-panel center act-${state}`}
        style={{ ['--accent' as string]: session.color }}
      >
        <div className="sp-head">
          <span className="sp-dot" />
          <span className="sp-name">{session.name}</span>
          <span className={`sp-badge badge-${badge.toLowerCase()}`}>{badge}</span>
        </div>
        <div className="sp-cwd">{shortCwd(session.cwd)}</div>
        <SphereHero session={session} state={state} lastOutputAt={lastOutputAt} />
      </div>
    )
  }

  const ps = panelState(session, state)
  return (
    <div
      data-session-id={session.id}
      className={`sphere-panel orbit act-${state} ps-${ps}`}
      style={{ ['--accent' as string]: STATE_COLOR[ps] }}
    >
      <div className="sp-head">
        <span className="sp-dot" />
        <span className="sp-name">{session.name}</span>
        <span className="sp-status">{STATE_LABEL[ps]}</span>
      </div>
      <div className="sp-info">
        {session.description ? (
          <p className="sp-desc">{session.description}</p>
        ) : (
          <p className="sp-desc sp-desc-empty">No description</p>
        )}
        <div className="sp-cwd">{shortCwd(session.cwd)}</div>
      </div>
    </div>
  )
}

/** At-a-glance status for the focused (center) panel: activity, tokens, uptime. */
function SphereHero({
  session,
  state,
  lastOutputAt
}: {
  session: SessionMeta
  state: ActivityState
  lastOutputAt: number
}): React.JSX.Element {
  const now = Date.now()
  const running = session.status === 'running'
  return (
    <div className="sp-hero">
      <ActivityChart data={activity.history(session.id)} bars={28} />
      <div className="sp-hero-row">
        <span className={`sp-hero-state act-${state}`}>{ACTIVITY_META[state].label}</span>
        <span className="sp-hero-time">{relativeTime(lastOutputAt || session.lastActiveAt, now)}</span>
      </div>
      <div className="sp-hero-row">
        <span className="sp-hero-label">Tokens</span>
        <span className="sp-hero-val">
          {tokenEstimate(activity.printableBytes(session.id))} out ·{' '}
          {tokenEstimate(activity.inputBytes(session.id))} in
        </span>
      </div>
      <div className="sp-hero-row">
        {running ? (
          <>
            <span className="sp-hero-label">{session.pid ? `PID ${session.pid}` : 'Running'}</span>
            <span className="sp-hero-val">
              {session.startedAt ? `up ${shortDuration(now - session.startedAt)}` : '—'}
            </span>
          </>
        ) : (
          <>
            <span className="sp-hero-label">Status</span>
            <span className="sp-hero-val">
              {session.status === 'exited'
                ? `exited (${session.exitCode ?? '?'})`
                : session.status}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
```

> Note what was removed vs. the old file: the `useStore`-based `startedIds` lookup, the `TerminalPreview` import, and the `live` prop — none are used by the new orbit layout. `useStore` is still imported but now unused; **delete the `import { useStore }` line** to satisfy `noUnusedLocals`. (Double-check: it is not referenced anywhere in the new file.)

- [ ] **Step 2: Remove the now-dead `useStore` import**

Confirm the new `SpherePanel.tsx` does not reference `useStore`. Delete this line from the top of the file:

```tsx
import { useStore } from '../../state/store'
```

- [ ] **Step 3: Add the orbit info CSS**

In `src/styles/sphere.css`, after the `.sp-cwd` rule block (ends ~line 180), add:

```css
/* ---- Orbit (non-selected) panel info layout ---- */
.sp-status {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: var(--accent);
  flex-shrink: 0;
}
.sp-info {
  padding: 0 10px 9px;
}
.sp-desc {
  margin: 0 0 6px;
  font-size: 11px;
  line-height: 1.35;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sp-desc-empty {
  color: var(--text-faint);
  font-style: italic;
}
.sp-info .sp-cwd {
  padding: 0;
}
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Catches a stray `useStore`/`live`/`started` reference if any survived.)

- [ ] **Step 5: Build and run the Sphere smoke test**

Run: `npm run build && node_modules/.bin/electron scripts/workspace-smoke.cjs`
Expected: ends with a `*_RESULT code=0` line (exit 0). This exercises the dashboard cards, previews, focus, and the Sphere end-to-end. On a headless box this needs a display/GPU; if unavailable, note that and rely on the manual check below.

- [ ] **Step 6: Manual verification**

Run `npm run dev`. Then:
1. Create a session and give it a description. Open the Sphere view. A **non-selected** panel shows: name + an uppercase status label, the description (≤2 lines), and the directory — **no terminal preview**. Empty-description panels read "No description" in faint italic.
2. The panel border/glow/dot color matches status: green while producing output (running), amber when waiting for input, blue when idle, grey when stopped/exited. Select it → it becomes the center panel with the accent color + status hero.
3. Right-click/⋯ → "Edit…", change the description, Save. The orbit panel updates. Restart the app (`npm run dev` again) — the description persists.

- [ ] **Step 7: Commit**

```bash
git add src/features/sphere/SpherePanel.tsx src/styles/sphere.css
git commit -m "feat: state-colored info layout for non-selected Sphere panels"
```

---

## Notes for the implementer

- **`--text-dim` / `--green` / `--amber` / `--blue`** are existing theme variables (used by the `.badge-*` rules in `sphere.css`); no new variables are needed.
- The `act-${state}` class is retained on both panels for any existing activity-driven CSS; the new color behavior is driven by the inline `--accent` value, not by `act-*`.
- Folding `exited`/`error` into grey "stopped" is intentional (per the spec) — there is deliberately no distinct crash color.
- If the Sphere smoke script can't run in your environment (no GPU/display), do Step 6's manual check instead and say so in the task review.
