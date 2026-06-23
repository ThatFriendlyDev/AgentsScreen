# Design: bigger, beveled-slab Sphere panels

**Date:** 2026-06-23
**Status:** Approved
**Branch:** feature/session-panel-info (continuation)

## Problem

The Sphere wall panels ("boxes") read flat and a touch small. Make them bigger and
give them tactile depth (a raised-slab look).

## Scope

CSS-only change to `src/styles/sphere.css`. No TS/layout/data changes. The curved
wall layout (`sphereLayout.ts`) and the per-slot 3D scale are unchanged.

## Decisions (from brainstorming)

1. **Depth style:** beveled raised slab (bevel + gradient face + stronger drop
   shadow), not just floating elevation.
2. **Size:** moderate, ~+20% (low overlap risk on the fixed wall — no spacing change).

## Design

### Sizing (~+20%)
- `.sphere-panel` width **222 → 264px**.
- `.sphere-panel.center` width **288 → 340px**.
- Text bumps: `.sp-name` 12.5 → 13.5px; `.center .sp-name` 15 → 16px; `.sp-desc`
  11 → 12px; `.sp-status` 9.5 → 10px; `.sp-cwd` 10 → 10.5px.
- The `workspace-smoke.cjs` check asserts the rendered center panel width is
  `> 120 && < 620`px. At 340px CSS width the rendered `centerW` is ~505px (was ~428
  at 288px) — safely inside the bound. Do not exceed a center width that pushes
  rendered `centerW` ≥ 620.

### Beveled raised-slab depth
Applied to `.sphere-panel` (base), with `.center` getting a stronger cast shadow.

- **Face:** replace the flat `background: rgba(11,14,24,0.94)` with a top→bottom
  gradient so light reads from above:
  `background: linear-gradient(180deg, rgba(22,27,42,0.96), rgba(9,12,20,0.97));`
- **Bevel (inset edges):** `inset 0 1px 0 rgba(255,255,255,0.10)` (bright top inner
  edge) and `inset 0 -1px 0 rgba(0,0,0,0.55)` (dark bottom inner edge).
- **Elevation (cast shadow):** a tight contact shadow `0 2px 5px rgba(0,0,0,0.5)`
  plus a soft cast `0 14px 30px -8px rgba(0,0,0,0.7)`.
- **Accent:** keep the accent-tinted border and a trimmed accent glow
  `0 0 22px -10px var(--accent)`.
- Full `.sphere-panel` box-shadow becomes (order matters — insets first):
  ```css
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    inset 0 -1px 0 rgba(0, 0, 0, 0.55),
    0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent),
    0 2px 5px rgba(0, 0, 0, 0.5),
    0 14px 30px -8px rgba(0, 0, 0, 0.7),
    0 0 22px -10px var(--accent);
  ```
- **Hover:** keep the existing `transform: scale(1.05)` and deepen the cast shadow
  (e.g. `0 18px 40px -8px rgba(0,0,0,0.72)`) so the slab lifts further; keep the
  bevel insets and brighten the accent border/glow as today.
- **Center:** keep its larger accent border; add the same bevel insets and a bigger
  cast shadow (`0 22px 50px -10px rgba(0,0,0,0.72)`) for prominence.

`.sphere-panel` already has `overflow: hidden` + `border-radius`, so the inset bevel
renders cleanly within the rounded rectangle. The gradient face stays dark enough
for text contrast (top `rgba(22,27,42,.96)` is only slightly lighter than today).

## Files touched
- `src/styles/sphere.css` (sizing + depth rules; no other files).

## Testing
- `npm run build` then `node_modules/.bin/electron scripts/workspace-smoke.cjs`
  (pass = `WS_RESULT code=0`; confirms render and that `centerW` stays in
  `(120, 620)`).
- Manual: open the Sphere view — panels are visibly larger and read as raised slabs
  (top-lit bevel, clear drop shadow); the selected center panel sits proudly above
  the wall; hover lifts a panel further; neighbours don't overlap badly.

## Risks / notes
- A bevel that's too strong can look heavy; values above are tuned subtle.
- If a future size increase pushes rendered `centerW` toward 620, the smoke bound
  (or the wall spacing) would need adjusting — out of scope at +20%.
