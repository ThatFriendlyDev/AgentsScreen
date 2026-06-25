# Sphere Terminal Dock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the selected session's interactive terminal from the Sphere inspector into a full-width, height-resizable dock at the bottom of the wall area (the canvas shrinks to make room).

**Architecture:** Add a persisted `sphereTermHeight` layout size, extend `ResizeHandle` to resize vertically, then create `SphereTerminalDock` and restructure `SphereView`'s `.sphere-area` into a vertical flex (3D stage on top, dock on the bottom), removing the inspector's terminal section so the single reparented xterm has exactly one mount.

**Tech Stack:** Electron 31, React 18 + Zustand, TypeScript (strict), xterm via a reparenting registry.

## Global Constraints

- TypeScript strict (`noUnusedLocals` / `noUnusedParameters`) — remove now-unused imports/locals when you move code (e.g. `statusSummary`, `TerminalMount`, `started` leave `SessionDetails`).
- **No unit-test runner.** Gates: `npm run typecheck`, then `npm run build`, then the Sphere smoke `node_modules/.bin/electron scripts/workspace-smoke.cjs` (pass = `WS_RESULT code=0`). The smoke is timing-flaky — re-run 2–3× and rely on a clean pass with `rendererErrors=[]`.
- The xterm terminal is a single reparented DOM instance per session — exactly one `TerminalMount` may be live per session at a time. The inspector's `TerminalMount` must be removed in the same change that adds the dock's.
- Layout sizes persist via `setLayout(patch: Partial<WorkspaceLayout>)`; the main store merges the patch (`{...layout, ...patch}`) so a new field round-trips once it's on `WorkspaceLayout` and defaulted in the loader.
- Height resize mirrors the existing width pattern: `onResize={(clientY) => setSphereTermHeight(window.innerHeight - clientY)}`, clamped in the store setter.

### Verification model
No unit runner. Per-task gate is `npm run typecheck`; Task 3 also runs `npm run build` + the Sphere smoke. Manual interactive checks are listed where behavior changes.

---

### Task 1: Persisted `sphereTermHeight` layout size

**Files:**
- Modify: `src/types/workspace.ts`
- Modify: `electron/main/store.ts`
- Modify: `src/state/store.ts`

**Interfaces:**
- Produces: `WorkspaceLayout.sphereTermHeight: number` (default 320); store state `sphereTermHeight: number` + action `setSphereTermHeight(n: number): void` (clamped 140–800, debounce-persisted).

- [ ] **Step 1: Add the field to `WorkspaceLayout` + default**

In `src/types/workspace.ts`, add to the `WorkspaceLayout` interface after the `detailsWidth: number` line:

```ts
  sidebarWidth: number
  detailsWidth: number
  /** Height (px) of the Sphere view's bottom terminal dock. */
  sphereTermHeight: number
```

And in `DEFAULT_LAYOUT`, change the `detailsWidth` line to add the new field:

```ts
  sidebarWidth: 272,
  detailsWidth: 360,
  sphereTermHeight: 320
```

- [ ] **Step 2: Default it in the main-process loader**

In `electron/main/store.ts`, the `const layout: WorkspaceLayout = { ... }` reader currently ends with the `detailsWidth` line. Add a trailing comma and the new field:

```ts
          sidebarWidth: Number.isFinite(rl.sidebarWidth) ? rl.sidebarWidth : DEFAULT_LAYOUT.sidebarWidth,
          detailsWidth: Number.isFinite(rl.detailsWidth) ? rl.detailsWidth : DEFAULT_LAYOUT.detailsWidth,
          sphereTermHeight: Number.isFinite(rl.sphereTermHeight)
            ? rl.sphereTermHeight
            : DEFAULT_LAYOUT.sphereTermHeight
```

(`setLayout` already spreads the patch, so no change is needed there.)

- [ ] **Step 3: Wire the renderer store**

In `src/state/store.ts`:

(a) State interface — after `detailsWidth: number` (~line 38):

```ts
  detailsWidth: number
  sphereTermHeight: number
```

(b) Action interface — after `setDetailsWidth(n: number): void` (~line 87):

```ts
  setDetailsWidth(n: number): void
  setSphereTermHeight(n: number): void
```

(c) `writeLayout()` payload — change the `detailsWidth` line (~line 127) to add the field:

```ts
      sidebarWidth: s.sidebarWidth,
      detailsWidth: s.detailsWidth,
      sphereTermHeight: s.sphereTermHeight
```

(d) Initial state — after `detailsWidth: 360,` (~line 210):

```ts
      detailsWidth: 360,
      sphereTermHeight: 320,
```

(e) Hydration from persisted layout — after `detailsWidth: layout.detailsWidth ?? 360,` (~line 245):

```ts
      detailsWidth: layout.detailsWidth ?? 360,
      sphereTermHeight: layout.sphereTermHeight ?? 320,
```

(f) Setter — immediately after the `setDetailsWidth(n) { ... }` action (~line 522):

```ts
  setDetailsWidth(n) {
    set({ detailsWidth: Math.max(300, Math.min(680, Math.round(n))) })
    persistLayout()
  },
  setSphereTermHeight(n) {
    set({ sphereTermHeight: Math.max(140, Math.min(800, Math.round(n))) })
    persistLayout()
  },
```

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Both projects: `workspace.ts` is shared; the main store and renderer store both compile against the new field.)

- [ ] **Step 5: Commit**

```bash
git add src/types/workspace.ts electron/main/store.ts src/state/store.ts
git commit -m "feat: add persisted sphereTermHeight layout size"
```

---

### Task 2: Vertical resize support in `ResizeHandle`

**Files:**
- Modify: `src/components/ResizeHandle.tsx`
- Modify: `src/styles/global.css`

**Interfaces:**
- Produces: `ResizeHandle` now accepts `side: 'left' | 'right' | 'top' | 'bottom'`; for `top`/`bottom` it reports `clientY`, for `left`/`right` it reports `clientX` (callers already name their own param).

- [ ] **Step 1: Extend the component**

Replace the entire contents of `src/components/ResizeHandle.tsx` with:

```tsx
import { useRef } from 'react'

/**
 * A thin draggable divider on an edge of a panel. For left/right it reports the
 * pointer's clientX; for top/bottom it reports clientY. The parent maps that to a
 * width or height.
 */
export function ResizeHandle({
  side,
  onResize
}: {
  side: 'left' | 'right' | 'top' | 'bottom'
  onResize: (clientPos: number) => void
}): React.JSX.Element {
  const dragging = useRef(false)
  // A left/right divider is a vertical bar (horizontal resize → clientX).
  const horizontalResize = side === 'left' || side === 'right'
  return (
    <div
      className={`resize-handle resize-${side}`}
      role="separator"
      aria-orientation={horizontalResize ? 'vertical' : 'horizontal'}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        e.preventDefault()
      }}
      onPointerMove={(e) => {
        if (dragging.current) onResize(horizontalResize ? e.clientX : e.clientY)
      }}
      onPointerUp={(e) => {
        dragging.current = false
        e.currentTarget.releasePointerCapture?.(e.pointerId)
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
    />
  )
}
```

- [ ] **Step 2: Add the horizontal-bar CSS**

In `src/styles/global.css`, immediately after the `.resize-handle.resize-left { left: -4px; }` rule (~line 260), add:

```css
.resize-handle.resize-top {
  top: -4px;
  bottom: auto;
  left: 0;
  right: 0;
  width: auto;
  height: 8px;
  cursor: row-resize;
}
.resize-handle.resize-top::after {
  top: 3px;
  bottom: auto;
  left: 0;
  right: 0;
  width: auto;
  height: 2px;
}
```

- [ ] **Step 3: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Existing callers `onResize={onDetailsResize}` / `side="left"` still satisfy the widened union.)

- [ ] **Step 4: Commit**

```bash
git add src/components/ResizeHandle.tsx src/styles/global.css
git commit -m "feat: vertical (top) orientation for ResizeHandle"
```

---

### Task 3: Terminal dock — move the terminal from the inspector to the bottom of the wall

**Files:**
- Create: `src/features/sphere/SphereTerminalDock.tsx`
- Modify: `src/features/sphere/SphereView.tsx`
- Modify: `src/features/sphere/SessionDetails.tsx`
- Modify: `src/styles/sphere.css`
- Modify: `scripts/workspace-smoke.cjs`

**Interfaces:**
- Consumes: `sphereTermHeight` + `setSphereTermHeight` (Task 1); `ResizeHandle side="top"` (Task 2); existing `TerminalMount`, `useSessionActivity`, `startedIds`, `start`, `ACTIVITY_META`/`ActivityState`.
- Produces: `SphereTerminalDock({ session }: { session: SessionMeta })`.

- [ ] **Step 1: Create `SphereTerminalDock`**

Create `src/features/sphere/SphereTerminalDock.tsx`:

```tsx
import { useStore } from '../../state/store'
import type { SessionMeta } from '../../types/session'
import type { ActivityState } from '../../types/workspace'
import { useSessionActivity } from '../dashboard/useSessionActivity'
import { TerminalMount } from '../workspace/TerminalMount'
import { ResizeHandle } from '../../components/ResizeHandle'
import { PlayIcon } from '../../components/Icons'

function statusSummary(session: SessionMeta, state: ActivityState): string {
  switch (session.status) {
    case 'running':
      return state === 'active'
        ? 'Running (active output)'
        : state === 'waiting'
          ? 'Waiting for input'
          : state === 'starting'
            ? 'Starting…'
            : 'Running (idle)'
    case 'exited':
      return `Exited (code ${session.exitCode ?? '?'})`
    case 'error':
      return session.errorMessage ?? 'Error'
    default:
      return 'Stopped'
  }
}

/**
 * Full-width interactive terminal docked at the bottom of the Sphere wall for the
 * selected session. Height is user-resizable (drag the top edge) and persisted.
 * Mounts the same reparented xterm the inspector used, so the process + scrollback
 * survive the move.
 */
export function SphereTerminalDock({ session }: { session: SessionMeta }): React.JSX.Element {
  const height = useStore((s) => s.sphereTermHeight)
  const setSphereTermHeight = useStore((s) => s.setSphereTermHeight)
  const started = useStore((s) => s.startedIds).has(session.id)
  const start = useStore((s) => s.start)
  const { state } = useSessionActivity(session)
  const isRunning = session.status === 'running'

  return (
    <div className="sphere-term-dock" style={{ height }}>
      <ResizeHandle
        side="top"
        onResize={(clientY) => setSphereTermHeight(window.innerHeight - clientY)}
      />
      <div className="sphere-term-head">
        <span className="sphere-term-title" title={session.name}>
          {session.name}
        </span>
        {isRunning ? (
          <span className="live-dot">● Live</span>
        ) : (
          <span className="details-status-mini">{statusSummary(session, state)}</span>
        )}
      </div>
      {started ? (
        <div className="sphere-term-body">
          <TerminalMount sessionId={session.id} />
        </div>
      ) : (
        <div className="sphere-term-body sphere-term-empty">
          <p>Session not started.</p>
          <button className="btn btn-primary btn-sm" onClick={() => start(session.id)}>
            <PlayIcon size={14} /> Start to interact
          </button>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Restructure `SphereView` (stage wrapper + dock)**

In `src/features/sphere/SphereView.tsx`, add ONE new import directly below the existing `import { SessionDetails } from './SessionDetails'` line (do not re-add SessionDetails — it's already imported):

```tsx
import { SphereTerminalDock } from './SphereTerminalDock'
```

Then wrap the canvas + overlays in a `.sphere-stage` div and render the dock after it. Replace the existing `<div className="sphere-area"> … </div>` block with:

```tsx
      <div className="sphere-area">
        <div className="sphere-stage">
          <Canvas
            className="sphere-canvas"
            camera={{ position: [0, 0, 15.5], fov: 32 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault())
            }}
            onPointerMissed={(e) => {
              const t = e.target as HTMLElement | null
              if (t?.closest?.('[data-session-id]')) return
              deselect()
            }}
          >
            <color attach="background" args={['#070a12']} />
            <fog attach="fog" args={['#070a12', 16, 30]} />
            {sessions.length > 0 && <SphereScene />}
          </Canvas>

          {sessions.length === 0 && (
            <div className="sphere-empty">
              <p>No sessions yet — create one to populate the wall.</p>
              <button className="btn btn-primary" onClick={openNewSession}>
                <PlusIcon /> <span>New session</span>
              </button>
            </div>
          )}

          {sessions.length > 0 && (
            <div className="sphere-count">
              {sessions.length} session{sessions.length === 1 ? '' : 's'}
              {sessions.length > 9 ? ` · showing 9 (drag for more)` : ''}
            </div>
          )}

          <div className="sphere-hint">
            Drag to rotate • Scroll to zoom • Click a panel to select • Double-click to focus • Click
            empty space to deselect
          </div>
        </div>

        {selected && <SphereTerminalDock session={selected} />}
      </div>
```

(The rest of `SphereView` — the `{selected ? <SessionDetails…/> : <aside…>}` block — is unchanged.)

- [ ] **Step 3: Remove the terminal section from the inspector**

In `src/features/sphere/SessionDetails.tsx`:

(a) Delete the `statusSummary` helper function (the `function statusSummary(session, state) { … }` block near the top of the file).

(b) Remove the now-unused imports: `TerminalMount` (`import { TerminalMount } from '../workspace/TerminalMount'`) and, from the icons import, leave `PlayIcon` ONLY IF still used — it is (the actions row "Start" button), so keep it. Keep `ACTIVITY_META` (still used by the status line) and `relativeTime`/`tokenEstimate`/`activity` (still used by the grid/chart).

(c) Remove the `const started = useStore((s) => s.startedIds).has(session.id)` line (it's only used by the deleted terminal block).

(d) Delete the entire terminal block — the output-head and both terminal branches:

```tsx
      <div className="details-output-head">
        <span>Terminal</span>
        {isRunning ? (
          <span className="live-dot">● Live</span>
        ) : (
          <span className="details-status-mini">{statusSummary(session, state)}</span>
        )}
      </div>
      {started ? (
        <div className="details-term">
          <TerminalMount sessionId={session.id} />
        </div>
      ) : (
        <div className="details-term details-term-empty">
          <p>Session not started.</p>
          <button className="btn btn-primary btn-sm" onClick={() => start(session.id)}>
            <PlayIcon size={14} /> Start to interact
          </button>
        </div>
      )}
```

Keep everything else (the head, status line, `details-grid`, `ActivityChart`, and the `details-actions` row). Note `isRunning`, `start`, and `PlayIcon` remain used by the actions row — do not remove them. `state` from `useSessionActivity` is still used (status label) — keep it.

- [ ] **Step 4: Add the dock + stage CSS**

In `src/styles/sphere.css`:

(a) Change `.sphere-area` to a column flex. Replace:

```css
.sphere-area {
  position: relative;
  flex: 1;
  min-width: 0;
}
```

with:

```css
.sphere-area {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
```

(b) Change `.sphere-stage` from an absolute overlay to the flex stage. Replace its `position: absolute; inset: 0;` (the first two declarations of the `.sphere-stage` rule) with `position: relative; flex: 1; min-height: 0;` — keep the existing `overflow: hidden; cursor: grab; background: …; touch-action: none;`. The rule becomes:

```css
.sphere-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  cursor: grab;
  background:
    radial-gradient(circle at 50% 46%, rgba(40, 78, 160, 0.28), transparent 58%),
    radial-gradient(circle at 50% 120%, rgba(247, 118, 142, 0.06), transparent 50%);
  touch-action: none;
}
```

(c) Append the dock rules at the end of the file:

```css
/* ---- Bottom terminal dock (selected session's interactive terminal) ---- */
.sphere-term-dock {
  position: relative;
  flex-shrink: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--bg-term, #0d0e16);
  border-top: 1px solid var(--border-strong);
}
.sphere-term-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px;
  font-size: 12px;
  border-bottom: 1px solid var(--border);
}
.sphere-term-title {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sphere-term-body {
  flex: 1;
  position: relative;
  min-height: 0;
}
.sphere-term-body .terminal-mount {
  position: absolute;
  inset: 6px;
}
.sphere-term-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-dim);
}
```

- [ ] **Step 5: Update the smoke's terminal check**

In `scripts/workspace-smoke.cjs`, the terminal-presence probe currently reads:

```js
    const detailsTerm = await wc.executeJavaScript('!!document.querySelector(".details-term .xterm")')
```

The terminal now lives in the dock, so change the selector:

```js
    const detailsTerm = await wc.executeJavaScript('!!document.querySelector(".sphere-term-dock .xterm")')
```

(The variable name and the `ok` check stay; only the selector changes. The smoke selects a started session, so the dock renders with a live `.xterm`.)

- [ ] **Step 6: Typecheck**

Run: `npm run typecheck`
Expected: PASS. (Watch for leftover unused symbols in `SessionDetails` — `statusSummary`, `TerminalMount`, `started` must be gone; `isRunning`/`start`/`PlayIcon` must remain.)

- [ ] **Step 7: Build + Sphere smoke**

Run: `npm run build && node_modules/.bin/electron scripts/workspace-smoke.cjs`
Expected: `WS_RESULT code=0 SUCCESS=true` with `detailsTerm=true` (now sourced from `.sphere-term-dock .xterm`) and `rendererErrors=[]`. The smoke is flaky — re-run 2–3× and accept a clean pass (`sphere=4 center=true`).

- [ ] **Step 8: Manual verification**

Run `npm run dev`, open the Sphere view, select a **started** session:
1. The interactive terminal opens full-width at the **bottom** of the wall; the inspector on the right no longer shows a terminal.
2. Drag the dock's **top edge** up/down — the dock resizes and the 3D canvas shrinks/grows to match; the size persists across an app restart.
3. Select a **not-started** session → the dock shows "Session not started — Start to interact"; clicking Start launches it and the terminal appears.
4. Click empty space to deselect → the dock disappears and the canvas fills the area.

- [ ] **Step 9: Commit**

```bash
git add src/features/sphere/SphereTerminalDock.tsx src/features/sphere/SphereView.tsx src/features/sphere/SessionDetails.tsx src/styles/sphere.css scripts/workspace-smoke.cjs
git commit -m "feat: dock the selected session's terminal at the bottom of the Sphere wall"
```

---

## Notes for the implementer
- `--bg-term`, `--border`, `--border-strong`, `--text-dim` are existing theme tokens; `.live-dot` and `.details-status-mini` are existing classes reused by the dock head.
- The single-instance reparented xterm means Step 3 (remove inspector terminal) and Steps 1–2 (add dock) are one commit — never leave both mounts in the tree.
- `window.innerHeight - clientY` mirrors the inspector's `window.innerWidth - clientX` width math; the store clamp (140–800) keeps the dock usable.
