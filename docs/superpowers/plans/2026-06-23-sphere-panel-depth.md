# Bigger Beveled-Slab Sphere Panels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Sphere wall panels ~20% bigger and give them a beveled raised-slab depth (gradient face, inset bevel edges, layered drop shadow).

**Architecture:** Pure CSS edits to `src/styles/sphere.css` — adjust panel widths + text sizes, and replace the flat fill/shadow with a gradient face + inset bevel + layered cast shadow. No TS/layout/data changes.

**Tech Stack:** CSS (electron-vite renderer bundle).

## Global Constraints

- CSS-only; touch only `src/styles/sphere.css`.
- No unit-test runner. Gate is `npm run build` then the Sphere smoke `node_modules/.bin/electron scripts/workspace-smoke.cjs` (pass = `WS_RESULT code=0`). The smoke asserts the rendered center panel width is `> 120 && < 620`px — the 340px center stays within it (~505px rendered). Do not exceed it.
- Every `box-shadow` that applies to a panel state must include the bevel insets, because `box-shadow` fully replaces (no merging) across the base/`:hover`/`.center` rules. Insets go first in each list.
- `--accent` is the panel's color (state color on orbit panels, session color on center) — keep the accent ring/glow layers.

---

### Task 1: Bigger, beveled-slab panel styling

**Files:**
- Modify: `src/styles/sphere.css`

- [ ] **Step 1: Read the current panel rules**

Open `src/styles/sphere.css` and locate the `.sphere-panel`, `.sphere-panel:hover`, and `.sphere-panel.center` rules (around lines 83–114) and the text rules `.sp-name`, `.center .sp-name`, `.sp-desc`, `.sp-status`, `.sp-cwd`. Confirm they match the "old" blocks below before editing (the prior feature added `.sp-desc`/`.sp-status`; if their surrounding text differs, change only the `font-size` value named in Step 5).

- [ ] **Step 2: Replace the base `.sphere-panel` rule**

Replace this block:

```css
.sphere-panel {
  width: 222px;
  background: rgba(11, 14, 24, 0.94);
  border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--border-strong));
  border-radius: 11px;
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent),
    0 8px 26px rgba(0, 0, 0, 0.6),
    0 0 22px -8px var(--accent);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    border-color 0.14s ease;
}
```

with:

```css
.sphere-panel {
  width: 264px;
  background: linear-gradient(180deg, rgba(22, 27, 42, 0.96), rgba(9, 12, 20, 0.97));
  border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--border-strong));
  border-radius: 11px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    inset 0 -1px 0 rgba(0, 0, 0, 0.55),
    0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent),
    0 2px 5px rgba(0, 0, 0, 0.5),
    0 14px 30px -8px rgba(0, 0, 0, 0.7),
    0 0 22px -10px var(--accent);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    border-color 0.14s ease;
}
```

- [ ] **Step 3: Replace the `.sphere-panel:hover` rule**

Replace this block:

```css
.sphere-panel:hover {
  transform: scale(1.05);
  border-color: var(--accent);
  box-shadow:
    0 0 0 1px var(--accent),
    0 12px 34px rgba(0, 0, 0, 0.62),
    0 0 40px -10px var(--accent);
}
```

with:

```css
.sphere-panel:hover {
  transform: scale(1.05);
  border-color: var(--accent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 -1px 0 rgba(0, 0, 0, 0.55),
    0 0 0 1px var(--accent),
    0 3px 7px rgba(0, 0, 0, 0.52),
    0 18px 40px -8px rgba(0, 0, 0, 0.72),
    0 0 40px -10px var(--accent);
}
```

- [ ] **Step 4: Replace the `.sphere-panel.center` rule**

Replace this block:

```css
.sphere-panel.center {
  width: 288px;
  border-color: var(--accent);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent),
    0 16px 44px rgba(0, 0, 0, 0.6),
    0 0 54px -12px var(--accent);
}
```

with:

```css
.sphere-panel.center {
  width: 340px;
  border-color: var(--accent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    inset 0 -1px 0 rgba(0, 0, 0, 0.6),
    0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent),
    0 4px 9px rgba(0, 0, 0, 0.5),
    0 22px 50px -10px rgba(0, 0, 0, 0.72),
    0 0 54px -12px var(--accent);
}
```

- [ ] **Step 5: Bump the text sizes**

Make these five single-value changes (change only the `font-size`; leave every other property untouched):
- `.sp-name` → `font-size: 13.5px;` (was `12.5px`)
- `.center .sp-name` → `font-size: 16px;` (was `15px`)
- `.sp-desc` → `font-size: 12px;` (was `11px`)
- `.sp-status` → `font-size: 10px;` (was `9.5px`)
- `.sp-cwd` → `font-size: 10.5px;` (was `10px`)

- [ ] **Step 6: Build**

Run: `npm run build`
Expected: succeeds (all three bundles); CSS compiles.

- [ ] **Step 7: Sphere smoke**

Run: `node_modules/.bin/electron scripts/workspace-smoke.cjs`
Expected: `WS_RESULT code=0 SUCCESS=true`, with `centerW` reported between 120 and 620 (will be ~480–520). If it can't run for lack of display/GPU, report the exact error and rely on the build.

- [ ] **Step 8: Manual look**

Run `npm run dev`, open the Sphere view. Confirm: panels are visibly larger; each reads as a raised slab (top-lit bevel highlight, darker bottom edge, clear drop shadow); the selected center panel sits proudly above the wall; hovering a panel lifts it further; neighbours don't overlap badly. Description/status/cwd text is comfortably readable.

- [ ] **Step 9: Commit**

```bash
git add src/styles/sphere.css
git commit -m "feat: bigger, beveled-slab Sphere wall panels"
```

---

## Notes for the implementer
- `rgba(...)` literals, `color-mix(...)`, and `var(--accent)` are all already used in this file — no new tokens.
- The inset bevel renders cleanly because `.sphere-panel` keeps `overflow: hidden` + `border-radius: 11px`.
- If the smoke's `centerW` comes back ≥ 620, the center width is too large — but at 340px it should land ~480–520; do not increase it further without adjusting the smoke bound (out of scope).
