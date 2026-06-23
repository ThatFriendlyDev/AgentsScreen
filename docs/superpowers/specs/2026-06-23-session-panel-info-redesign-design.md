# Design: state-colored info panels for non-selected Sphere sessions

**Date:** 2026-06-23
**Status:** Approved (pending spec review)

## Problem

In the Sphere/wall view, the non-selected (orbit) panels currently render a live
`TerminalPreview` (last 5 lines of output). That is noisy and hard to read across
the room. We want non-selected panels to instead show a calm, glanceable summary:
a per-session **description**, the **name**, the **status**, and the **directory** —
and nothing else. Panel color should carry meaning (status), not decoration.

## Scope

- **In scope:** Sphere **orbit** (non-center) panels only. The center (selected)
  panel keeps its existing status hero. Dashboard cards are unchanged.
- **New capability:** a per-session `description`, assignable at create time and
  editable afterward. Because no per-session edit modal exists today, this also
  introduces a small Edit Session modal.
- **Out of scope:** dashboard card redesign, changes to the center panel,
  distinct error/crash coloring (folded into "stopped" per decision below).

## Decisions (from brainstorming)

1. **Panels affected:** Sphere orbit panels only.
2. **State colors:** four meaningful states; the app's other internal states fold
   in (see mapping). No separate red for crashes.
3. **Color source:** the **state color drives** the orbit panel (border/glow/dot).
   The per-session accent color is dropped on orbit panels (kept on center panel
   for identity).
4. **Where description is set:** the New Session modal **and** a new Edit Session
   modal.

## Design

### 1. Data model: per-session `description`

`src/types/session.ts`:
- `SessionMeta.description: string` (always present; default `''`).
- `CreateSessionInput.description?: string`.
- `UpdateSessionPatch.description?: string`.

`electron/main/session-manager.ts`:
- `load()` — read `raw.description`, coerce to string, trim, cap at 280 chars,
  default `''`.
- `create()` — set `description` from `(input.description ?? '').trim()` (capped).
- `update()` — `if (typeof patch.description === 'string') m.description =
  patch.description.trim()` (capped).

No new IPC channels: `createSession`/`updateSession` already pass the
input/patch objects through `ipc.ts` and `preload/index.ts` unchanged.

The 280-char cap is enforced in one helper (`clampDescription`) used by all three
sites so the rule lives in a single place.

### 2. Where description is set — New + Edit modals

**Shared field block.** Extract the form body shared by both modals into
`src/features/sessions/SessionFormFields.tsx`. It renders the name, description
(textarea), command, working directory (+ Browse), accent color, and env-var rows,
driven by props (controlled values + setters). This avoids duplicating ~150 lines.

- **New Session modal** (`NewSessionModal.tsx`): adopt `SessionFormFields`, add the
  description textarea, keep its extra controls ("Open as" target, "Start
  immediately", create/cancel footer). Pass `description` into `createSession`.
- **Edit Session modal** (new `EditSessionModal.tsx`): edits **name, description,
  command, working directory, accent color, env, auto-start** — the subset already
  honored by `manager.update()`. It loads the current session's values as the
  initial draft and calls `store.update(id, patch)` on save. It does **not** offer
  the "Open as" target (that's a creation-only concern).

**Opening the Edit modal.** Add `editSessionId: string | null` to the store with
`openEditSession(id)` / `closeEditSession()` (mirrors `newSessionOpen`). Render
`EditSessionModal` when set. Add an **"Edit…"** item to the existing context menus
that already have "Rename": dashboard `SessionCard.tsx`, workspace
`SessionPanel.tsx`, and `Sidebar.tsx`.

### 3. Orbit panel redesign

In `SpherePanel.tsx`, the **orbit** branch (`center === false`) no longer renders
`TerminalPreview`. It renders a static info block:

- **Header:** state dot + **Name** + **status label**.
- **Body:** **description**, clamped to ~2 lines; faint "No description"
  placeholder when empty.
- **Footer:** **directory** via `shortCwd(session.cwd)`, monospace.

Removed from orbit panels: the WAITING/ACTIVE/etc. badge, terminal preview, tokens,
charts. The center panel branch is untouched (still `SphereHero`). The `live` prop
and the preview import path stay for the center/other usages but are no longer used
by orbit panels.

### 4. Colors with meaning (4 states)

New helper (co-located with `SpherePanel` or in a small module):

```
type PanelState = 'running' | 'waiting' | 'idle' | 'stopped'

function panelState(session: SessionMeta, activity: ActivityState): PanelState {
  if (session.status !== 'running') return 'stopped' // covers stopped/exited/error
  if (activity === 'waiting') return 'waiting'
  if (activity === 'idle') return 'idle'
  return 'running'                                    // covers active + starting
}
```

Mapping table:

| PanelState | Color var | Label | Folds in |
|---|---|---|---|
| running | `--green` | "Running" | `active`, `starting` |
| waiting | `--amber` | "Waiting for input" | `waiting` |
| idle | `--blue` | "Idle" | `idle` |
| stopped | `--text-dim` | "Stopped" | `stopped`, `exited`, `error` |

`STATE_COLOR: Record<PanelState, string>` maps to `var(--green)` etc. The orbit
panel sets `style={{ ['--accent']: STATE_COLOR[ps] }}`, so the existing
`.sphere-panel` border/glow/dot rules (which already key off `--accent`) reflect
status automatically — minimal CSS churn. The status label and dot inherit the same
color.

### 5. CSS

`src/styles/sphere.css`: add a small `.sp-info` block (description + directory
layout) styled for legibility at a distance — description with `-webkit-line-clamp:
2`, a faint placeholder variant, and the directory line reusing `.sp-cwd` styling.
The existing `.sphere-panel .terminal-preview` rule no longer applies to orbit
panels (kept for the center hero / dashboard).

## Files touched

- `src/types/session.ts` — `description` on `SessionMeta`, `CreateSessionInput`,
  `UpdateSessionPatch`.
- `electron/main/session-manager.ts` — `clampDescription` + load/create/update.
- `src/features/sessions/SessionFormFields.tsx` — new shared form block.
- `src/features/sessions/NewSessionModal.tsx` — use shared block, pass description.
- `src/features/sessions/EditSessionModal.tsx` — new edit modal.
- `src/state/store.ts` — `editSessionId` open/close.
- `src/features/dashboard/SessionCard.tsx`, `src/features/workspace/SessionPanel.tsx`,
  `src/features/sessions/Sidebar.tsx` — "Edit…" context-menu item.
- `src/App.tsx` (or wherever modals mount) — render `EditSessionModal`.
- `src/features/sphere/SpherePanel.tsx` — orbit info layout + `panelState` helper.
- `src/styles/sphere.css` — `.sp-info` layout.

## Testing

- `npm run typecheck` (the only static gate; strict).
- `npm run build` then `node_modules/.bin/electron scripts/workspace-smoke.cjs`
  (exercises dashboard cards, previews, focus, and the Sphere end-to-end).
- Manual: create a session with a description, confirm orbit panel shows
  name/status/description/directory and the panel color tracks running/waiting/
  idle/stopped; edit the description via the Edit modal and confirm it updates and
  persists across restart.

## Risks / notes

- Folding `exited`/`error` into grey "stopped" means crashes are not visually
  distinct (accepted per decision). Revisit if users miss crash signal.
- `SessionFormFields` extraction is a focused refactor of `NewSessionModal`; keep
  its existing behavior (validation, env rows, color picker) identical.
- Description cap (280) is a product guess; trivially adjustable in
  `clampDescription`.
