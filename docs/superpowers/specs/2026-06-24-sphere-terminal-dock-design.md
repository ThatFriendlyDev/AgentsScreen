# Design: bottom terminal dock in the Sphere view

**Date:** 2026-06-24
**Status:** Approved (pending spec review)
**Branch:** feature/session-panel-info (continuation)

## Problem

In the Sphere view, the selected session's interactive terminal lives in the narrow
right-hand inspector (`SessionDetails` → `.details-term`). The user wants the terminal
to open in a large, full-width dock at the **bottom of the wall area** instead, with
the 3D wall shrinking to make room.

## Scope

- Move the selected session's interactive terminal out of the inspector into a new
  full-width, height-resizable **terminal dock** at the bottom of the Sphere view's
  wall area. The 3D canvas shrinks as the dock grows (layout, not overlay).
- The inspector keeps everything else (name/description/working-dir/status/metadata/
  action buttons) but loses its Terminal section.
- **Out of scope:** the dashboard and the multi-panel workspace view (their terminals
  are unchanged); changing the inspector's other contents.

## Key constraint

The xterm terminal is a **single reparented DOM instance** per session (the
`TerminalRegistry` moves one element between slots). It can only be mounted in one
place at a time, so this is a **move** — the inspector cannot keep a second copy.

## Decisions (from brainstorming)

1. **Dock height:** resizable via a drag handle on the dock's top edge; default height,
   remembered/persisted.
2. **Dock width:** full width (edge-to-edge of the wall area).
3. **Canvas behavior:** the wall/canvas shrinks as the dock grows (the dock takes
   layout space in a vertical flex, it does not float over the canvas).
4. **Visibility:** the dock is rendered only when a session is selected.

## Design

### Layout — `.sphere-area` becomes a vertical flex column

`SphereView.tsx` restructures the `.sphere-area` into:
- **`.sphere-stage`** (`flex: 1; position: relative; min-height: 0`) — wraps the
  `<Canvas className="sphere-canvas">` (still `position: absolute; inset: 0`) and the
  existing overlays (`.sphere-empty`, `.sphere-count`, `.sphere-hint`). The stage fills
  the remaining height above the dock.
- **`<SphereTerminalDock>`** — rendered only when a session is selected; a full-width
  block at the bottom whose height is `sphereTermHeight`.

`.sphere-area { display: flex; flex-direction: column }`. The `.sphere-stage` class
already exists in `sphere.css` (cursor:grab, gradient background, `touch-action:none`,
currently `position:absolute; inset:0`) but is **not referenced by any markup** — it's a
dead/legacy rule plainly meant to be this stage wrapper. **Repurpose it:** apply
`className="sphere-stage"` to the new wrapper and change its positioning from
`position:absolute; inset:0` to `position:relative; flex:1; min-height:0`, keeping the
cursor / gradient background / touch-action.

### `SphereTerminalDock` (new component)

`src/features/sphere/SphereTerminalDock.tsx`, props `{ session: SessionMeta }`:
- A **top bar / resize row**: a `ResizeHandle` on the very top edge (vertical
  orientation) to drag the height, plus a small label (session name + `● Live` when
  running, else the `statusSummary`). This mirrors the inspector's old
  `.details-output-head`.
- **Body:**
  - started (session has a live terminal this run) → `<TerminalMount sessionId={session.id} />`
    (the same reparented xterm that used to mount in the inspector — scrollback and the
    running process survive the move).
  - not started → the "Session not started — Start to interact" empty state with a
    Start button (moved verbatim from `SessionDetails`).
- Pulls `start` and `startedIds` from the store exactly as `SessionDetails` did.

### Resize handle — vertical support

The existing `ResizeHandle` (`src/components/ResizeHandle.tsx`) only does horizontal
(`side: 'left'|'right'`, `onResize(clientX)`). Extend it to also support a vertical
orientation (`side: 'top'`) that calls `onResize(clientY)` and shows a row (`ns-resize`)
cursor. The dock computes height from `clientY` relative to the wall area's bottom.

### State & persistence

Add to the Zustand store (`store.ts`), mirroring `detailsWidth`/`sidebarWidth`:
- `sphereTermHeight: number` (default `320`), `setSphereTermHeight(n: number)` with the
  same clamp + debounce-persist via `layout:set` that the other layout sizes use.
- Persist field added to the layout slice that `store.ts` reads/writes (defaulted on
  load like the other sizes).

### Inspector change

`SessionDetails.tsx` drops its terminal block — the `.details-output-head` row and both
the `.details-term` (TerminalMount) and `.details-term-empty` branches. The
`statusSummary` helper and the `start`/`started` usages move to the dock (remove them
from `SessionDetails` if they become unused there to satisfy `noUnusedLocals`). The
"Focus / Restart / Start / Stop / Duplicate / Open Dir / Pin" action row stays.

### CSS (`sphere.css`)

- `.sphere-area` → column flex.
- `.sphere-stage` (or `-wrap`) → `position: relative; flex: 1; min-height: 0`.
- `.sphere-term-dock` → full width, `height: var via inline style`, dark terminal
  background, top border, hosts the resize handle + terminal/empty body. Reuse the
  `.details-term` / `.details-term-empty` look where practical.
- Keep `.sphere-hint` legible — it now lives inside `.sphere-stage`; ensure it isn't
  hidden behind the dock (it's within the stage, so it's fine).

## Files touched

- Create: `src/features/sphere/SphereTerminalDock.tsx`
- Modify: `src/features/sphere/SphereView.tsx` (stage wrapper + dock), `SessionDetails.tsx`
  (remove terminal section), `src/state/store.ts` (`sphereTermHeight` + setter + persist),
  `src/components/ResizeHandle.tsx` (vertical/top orientation), `src/styles/sphere.css`
  (column layout + dock styles), `scripts/workspace-smoke.cjs` (terminal-presence check).

## Testing

- `npm run typecheck` → `npm run build` → Sphere smoke
  (`node_modules/.bin/electron scripts/workspace-smoke.cjs`).
- **Smoke update:** the smoke currently asserts `detailsTerm = !!document.querySelector(".details-term .xterm")`.
  Since the terminal moves out of `.details-term`, update that check to the dock's
  location (e.g. `.sphere-term-dock .xterm`) — a necessary adaptation to the DOM change.
  The smoke selects a started session, so the dock should contain `.xterm`.
- Manual: select a started session → the terminal opens full-width at the bottom of the
  wall; drag its top edge to resize (canvas shrinks/grows accordingly, size persists
  across restart); the inspector no longer shows a terminal; selecting a not-started
  session shows "Start to interact" in the dock; deselecting hides the dock.

## Risks / notes

- The smoke is timing-flaky (see the `workspace-smoke-flaky` note) — re-run 2–3× and
  rely on a clean pass; `rendererErrors=[]` plus the dock containing `.xterm` is the
  signal.
- Reparenting: ensure exactly one `TerminalMount` is live per session at a time (the
  inspector's is removed in the same change), or the xterm element will be tugged
  between two mounts.
- The pre-existing `.sphere-stage` CSS rule must be checked for current use before the
  new wrapper reuses or renames that class.
