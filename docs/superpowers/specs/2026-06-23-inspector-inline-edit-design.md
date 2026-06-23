# Design: inline-editable identity fields in the inspector

**Date:** 2026-06-23
**Status:** Approved (pending spec review)
**Branch:** feature/session-panel-info (continuation)

## Problem

The inspector (`src/features/sphere/SessionDetails.tsx`, the right-hand details
panel for the selected session in the Sphere view) shows the session **name** and
**working directory** read-only, and does not surface the **description** at all.
The user wants to change the name, working directory ("location"), and description
directly from the inspector without opening a modal.

## Scope

- **In scope:** make Name, Description, and Working directory editable in the
  inspector panel as **always-on** fields (no click-to-edit toggle). Working
  directory gets a native Browse button.
- **Out of scope:** editing Command/env/color from the inspector (Command stays
  read-only there; those remain in the Edit modal). The dashboard cards, workspace
  panels, and sidebar are unchanged. No data-model/IPC changes — the field,
  `rename`, `update`, `validateDir`, and `selectDirectory` already exist.

## Decisions (from brainstorming)

1. **Edit UX:** always-on editable fields (live input/textarea), not click-to-edit
   and not an Edit button → modal.
2. **Working directory:** editable text input **plus** a Browse button (native
   directory picker), validated on commit.
3. **Name placement:** the Name stays as the prominent panel title (rendered as a
   title-styled input), not demoted to a labeled field.

## Design

### Component structure

Extract a new component `src/features/sphere/InspectorFields.tsx` that owns the
three editable identity fields (Name, Description, Working directory) and their
draft state + commit logic. The parent renders it **keyed by `session.id`**:

```tsx
<InspectorFields key={session.id} session={session} />
```

The `key` guarantees the local drafts reset when a different session is selected
(no stale draft bleed). This keeps `SessionDetails` (already ~178 lines) focused —
it renders `InspectorFields` at the top, then the read-only status row, the metrics
grid (with the Working Directory row removed), the activity chart, the terminal,
and the action buttons.

`InspectorFields` pulls `rename` and `update` from the store directly
(`useStore((s) => s.rename)`, `useStore((s) => s.update)`) and reads
`session.status` for the running hint. It renders:

- **Name** — a controlled `<input className="details-name-input">` styled as the
  panel title, with the existing pin button beside it (the `details-head` row).
- **Description** — a `<textarea className="input">` (`maxLength={280}`,
  `rows={2}`), placeholder "Add a description…".
- **Working directory** — `<input className="input">` + a Browse `<button
  className="btn">` in a `.field-row`, with an inline error slot and a hint slot.

### Draft state and commit behavior (always-on)

Each field holds a local draft seeded from `session` (via `useState` initializers;
reset is handled by the `key={session.id}` remount, so no resync effect is needed).
The inspector re-renders every second (`nowTick`) for relative times — local draft
state survives those re-renders, so typing is never clobbered.

- **Name** — `const [name, setName] = useState(session.name)`. Commit on blur and
  on Enter: `const v = name.trim(); if (v && v !== session.name) rename(session.id,
  v); else setName(session.name)` (empty reverts to current name; `rename` already
  ignores empty server-side).
- **Description** — `const [desc, setDesc] = useState(session.description)`. Commit
  on blur: `if (desc !== session.description) update(session.id, { description: desc
  })`. Empty is allowed (clears it). The main process trims and caps at 280
  (`clampDescription`).
- **Working directory** — `const [cwd, setCwd] = useState(session.cwd)` plus
  `const [cwdError, setCwdError] = useState<string | null>(null)`. Commit is async:
  - `commitCwd()`: `const v = cwd.trim(); if (!v) { setCwd(session.cwd);
    setCwdError(null); return } if (v === session.cwd) { setCwdError(null); return }
    const check = await window.agentAPI.validateDir(v); if (!check.ok) {
    setCwdError(check.error ?? 'Invalid directory'); return } setCwdError(null);
    update(session.id, { cwd: v })`.
  - Browse: `const dir = await window.agentAPI.selectDirectory(cwd || undefined); if
    (dir) { setCwd(dir); ... }` then run the same validate+commit path on `dir`.
  - On commit failure (invalid), keep the draft so the user can fix it; do not
    revert.

### Error handling and the running caveat

- Invalid directory → render `cwdError` in a `.details-field-error` line under the
  field.
- `manager.update()` applies command/cwd/env changes on the **next start/restart**;
  a currently-running PTY is not disturbed. So when `session.status === 'running'`,
  render a `.details-field-hint`: "Applies on next restart." Name and description
  update live (they don't depend on a restart).

### CSS and reuse

Reuse existing modal classes — `.input` (inputs + textarea), `.field-row` (cwd +
Browse), `.btn` (Browse). Add a small number of inspector-specific rules to
`src/styles/sphere.css`:

- `.details-name-input` — title-styled input (transparent background, inherits the
  `.details-name` font size/weight, subtle focus affordance).
- `.details-fields` — vertical layout wrapper for description + working directory.
- `.details-field-label` — small uppercase field label.
- `.details-field-error` — danger-colored error line.
- `.details-field-hint` — faint hint line.

## Files touched

- Create: `src/features/sphere/InspectorFields.tsx` — the three editable fields.
- Modify: `src/features/sphere/SessionDetails.tsx` — render `InspectorFields`;
  remove the read-only name `<h2>` and the "Working Directory" row from the
  read-only `details-grid` (keep Command/Started/Last Activity/Tokens).
- Modify: `src/styles/sphere.css` — the inspector field-layout rules above.

## Testing

- `npm run typecheck` (the static gate).
- `npm run build` then `node_modules/.bin/electron scripts/workspace-smoke.cjs`
  (exercises the Sphere, including the inspector mount, end-to-end; pass =
  `WS_RESULT code=0`).
- Manual: select a session; edit the name (persists, retitles the panel); add/edit
  the description (persists, shows on the orbit panel from the prior feature); edit
  the working directory by typing and via Browse (invalid path shows an error, valid
  path commits; running session shows the "next restart" hint). Restart the app and
  confirm all three persist.

## Risks / notes

- Always-on fields make accidental edits slightly easier than click-to-edit; commit
  only fires on blur/Enter with change detection, so stray focus without a change is
  a no-op.
- If an external actor changes the selected session while it's open, the draft can
  go stale until the session is re-selected (the `key` only resets on id change).
  Acceptable for a single-user desktop app.
- Working-directory edits not taking effect until restart is surfaced via the hint
  rather than forcing a restart (which would interrupt a running agent).
