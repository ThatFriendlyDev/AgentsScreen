# Inspector Inline-Edit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the session Name, Description, and Working directory editable as always-on fields directly in the Sphere inspector panel.

**Architecture:** A new `InspectorFields` component owns the three editable fields and their local-draft + commit logic, committing through the existing store actions (`rename`, `update`) and Electron dialogs (`validateDir`, `selectDirectory`). `SessionDetails` renders it keyed by `session.id` so drafts reset on session switch. No data-model, IPC, or store changes are needed — every action already exists.

**Tech Stack:** Electron 31, React 18 + Zustand, TypeScript (strict), electron-vite.

## Global Constraints

- TypeScript is strict with `noUnusedLocals` / `noUnusedParameters` — leave no unused import/param/local. (Note: `SessionDetails` keeps `togglePin` + `PinIcon` because its bottom action row still has a Pin button — do not remove those.)
- **This repo has NO unit-test runner.** The static gate is `npm run typecheck`; this task also has a `npm run build` + Sphere smoke gate. Do NOT add a Jest/Vitest harness or write unit tests.
- Reuse existing classes: `.input` (inputs + textarea), `.field-row` (input + Browse), `.field-label` (field labels), `.btn` (Browse button), `.icon-btn` (pin) — all defined in `src/styles/global.css`.
- Working-directory / description / name edits persist via `store.update`/`store.rename`; cwd & command changes only take effect on the next start/restart (a running PTY is not disturbed) — surface this for running sessions, do not force a restart.
- Description cap (280) and trimming are enforced in the main process (`clampDescription`) — the UI only needs `maxLength={280}`.

### Verification model (read before starting)

No unit-test runner exists. The per-task gate is `npm run typecheck`, then `npm run build`, then the Sphere smoke `node_modules/.bin/electron scripts/workspace-smoke.cjs` (pass = a `WS_RESULT code=0` line; `SUCCESS=true`). If the smoke cannot run for lack of a display/GPU, report the exact error and rely on typecheck + build — do not mark BLOCKED solely for that.

---

### Task 1: Inline-editable identity fields in the inspector

**Files:**
- Create: `src/features/sphere/InspectorFields.tsx`
- Modify: `src/features/sphere/SessionDetails.tsx`
- Modify: `src/styles/sphere.css`

**Interfaces:**
- Consumes (all already exist): `useStore` selectors `s.rename(id, name)`, `s.update(id, patch)` where `UpdateSessionPatch` accepts `{ cwd?: string; description?: string }`, `s.togglePin(id)`; `window.agentAPI.validateDir(path): Promise<{ ok: boolean; error?: string }>`; `window.agentAPI.selectDirectory(current?: string): Promise<string | null>`; `SessionMeta` fields `id`, `name`, `description`, `cwd`, `status`, `pinned`; the `PinIcon` and `FolderIcon` icons.
- Produces: `InspectorFields({ session }: { session: SessionMeta }): React.JSX.Element`, rendered by `SessionDetails` as `<InspectorFields key={session.id} session={session} />`.

- [ ] **Step 1: Create the `InspectorFields` component**

Create `src/features/sphere/InspectorFields.tsx` with exactly this content:

```tsx
import { useState } from 'react'
import type { SessionMeta } from '../../types/session'
import { useStore } from '../../state/store'
import { PinIcon, FolderIcon } from '../../components/Icons'

/**
 * Always-on editable identity fields for the inspector: the session name (styled
 * as the panel title), description, and working directory (with a Browse button
 * and path validation). Drafts are local state; the parent remounts this keyed by
 * session id, so the drafts reset when a different session is selected. Commits go
 * through the existing store actions on blur (and Enter for the single-line name).
 */
export function InspectorFields({ session }: { session: SessionMeta }): React.JSX.Element {
  const rename = useStore((s) => s.rename)
  const update = useStore((s) => s.update)
  const togglePin = useStore((s) => s.togglePin)

  const [name, setName] = useState(session.name)
  const [desc, setDesc] = useState(session.description)
  const [cwd, setCwd] = useState(session.cwd)
  const [cwdError, setCwdError] = useState<string | null>(null)

  const isRunning = session.status === 'running'

  const commitName = (): void => {
    const v = name.trim()
    if (v && v !== session.name) {
      rename(session.id, v)
      setName(v)
    } else {
      setName(session.name)
    }
  }

  const commitDesc = (): void => {
    if (desc !== session.description) update(session.id, { description: desc })
  }

  const commitCwd = async (next: string): Promise<void> => {
    const v = next.trim()
    if (!v) {
      setCwd(session.cwd)
      setCwdError(null)
      return
    }
    if (v === session.cwd) {
      setCwdError(null)
      return
    }
    const check = await window.agentAPI.validateDir(v)
    if (!check.ok) {
      setCwdError(check.error ?? 'Invalid directory')
      return
    }
    setCwdError(null)
    update(session.id, { cwd: v })
  }

  const browse = async (): Promise<void> => {
    const dir = await window.agentAPI.selectDirectory(cwd || undefined)
    if (!dir) return
    setCwd(dir)
    await commitCwd(dir)
  }

  return (
    <>
      <div className="details-head">
        <input
          className="details-name-input"
          value={name}
          spellCheck={false}
          title={session.name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            else if (e.key === 'Escape') {
              setName(session.name)
              e.currentTarget.blur()
            }
          }}
        />
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={15} />
        </button>
      </div>

      <div className="details-fields">
        <label className="details-field">
          <span className="field-label">Description</span>
          <textarea
            className="input"
            value={desc}
            placeholder="Add a description…"
            rows={2}
            maxLength={280}
            spellCheck={false}
            onChange={(e) => setDesc(e.target.value)}
            onBlur={commitDesc}
          />
        </label>

        <label className="details-field">
          <span className="field-label">Working directory</span>
          <div className="field-row">
            <input
              className="input"
              value={cwd}
              spellCheck={false}
              onChange={(e) => {
                setCwd(e.target.value)
                if (cwdError) setCwdError(null)
              }}
              onBlur={(e) => void commitCwd(e.target.value)}
            />
            <button type="button" className="btn" onClick={browse}>
              <FolderIcon /> <span>Browse</span>
            </button>
          </div>
          {cwdError && <span className="details-field-error">{cwdError}</span>}
          {isRunning && <span className="details-field-hint">Applies on next restart</span>}
        </label>
      </div>
    </>
  )
}
```

- [ ] **Step 2: Typecheck the new component in isolation**

Run: `npm run typecheck`
Expected: PASS. (The component is exported but not yet rendered — that's fine, exports aren't flagged as unused. If it fails, it's a real type error in the new file.)

- [ ] **Step 3: Render `InspectorFields` in `SessionDetails` and drop the now-duplicated read-only bits**

In `src/features/sphere/SessionDetails.tsx`:

(a) Add the import after the existing local imports (e.g. just below `import { ResizeHandle } from '../../components/ResizeHandle'`):

```tsx
import { InspectorFields } from './InspectorFields'
```

(b) Replace the read-only header block — these exact lines:

```tsx
      <div className="details-head">
        <h2 className="details-name" title={session.name}>
          {session.name}
        </h2>
        <button
          className={`icon-btn ${session.pinned ? 'on' : ''}`}
          title={session.pinned ? 'Unpin' : 'Pin'}
          onClick={() => togglePin(session.id)}
        >
          <PinIcon size={15} />
        </button>
      </div>
```

…with the single line:

```tsx
      <InspectorFields key={session.id} session={session} />
```

(c) Remove the read-only Working Directory row from the metrics grid — delete this exact line:

```tsx
        <Row label="Working Directory" value={session.cwd} mono />
```

Leave the `Command`, `Started`, `Last Activity`, and `Tokens (est.)` rows in place. Do NOT remove the `togglePin` selector or the `PinIcon` import — the bottom action row still uses both (its "Pin" button).

- [ ] **Step 4: Add inspector field styles**

In `src/styles/sphere.css`, immediately after the `.details-row dd.mono { … }` rule (the block ending around line 384), add:

```css
/* ---- Inspector editable identity fields ---- */
.details-name-input {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 3px 6px;
  font-size: 18px;
  font-weight: 600;
  font-family: inherit;
  color: var(--text);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
}
.details-name-input:hover {
  border-color: var(--border);
}
.details-name-input:focus {
  outline: none;
  background: var(--bg);
  border-color: var(--accent);
}
.details-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.details-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.details-field textarea.input {
  resize: vertical;
  min-height: 38px;
  line-height: 1.35;
}
.details-field-error {
  font-size: 11px;
  color: var(--danger);
}
.details-field-hint {
  font-size: 11px;
  color: var(--text-faint);
}
```

- [ ] **Step 5: Typecheck the integrated change**

Run: `npm run typecheck`
Expected: PASS. (Catches any unused symbol left in `SessionDetails` — e.g. if `Row` became unused, which it should NOT since other rows remain.)

- [ ] **Step 6: Build**

Run: `npm run build`
Expected: succeeds (all three bundles).

- [ ] **Step 7: Sphere smoke**

Run: `node_modules/.bin/electron scripts/workspace-smoke.cjs`
Expected: a `WS_RESULT code=0` line with `SUCCESS=true`. (Exercises the Sphere view including the inspector mount.) If it cannot run for lack of display/GPU, report the exact error and rely on Steps 5–6.

- [ ] **Step 8: Manual verification**

Run `npm run dev`. Select a session in the Sphere view, then in the inspector:
1. Edit the **Name** input (the panel title) and press Enter / click away → the title persists; the session renames everywhere.
2. Type in the **Description** textarea and blur → it persists, and the session's non-selected orbit panel shows the new description.
3. Edit the **Working directory**: type a bogus path and blur → an inline error appears, no commit; type/Browse to a real path → it commits (and for a running session the "Applies on next restart" hint is shown).
4. Restart the app (`npm run dev` again) → name, description, and directory all persisted.

- [ ] **Step 9: Commit**

```bash
git add src/features/sphere/InspectorFields.tsx src/features/sphere/SessionDetails.tsx src/styles/sphere.css
git commit -m "feat: inline-editable name, description, and working directory in the inspector"
```

---

## Notes for the implementer

- The `key={session.id}` on `<InspectorFields>` is load-bearing: it remounts the component (resetting all four `useState` drafts) when the selected session changes. Do not replace it with a `useEffect` resync.
- `commitName` normalizes the draft to the trimmed value on a successful rename so the input doesn't keep trailing whitespace.
- `commitCwd` is intentionally not reverted on an invalid path — the bad draft stays so the user can fix it; the error line explains why nothing was saved.
- `var(--danger)` / `var(--text-faint)` / `var(--border)` / `var(--bg)` / `--radius-sm` are existing theme tokens — do not define them.
