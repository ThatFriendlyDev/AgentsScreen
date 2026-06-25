# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

AgentScreens is an Electron + React + TypeScript desktop app for running and monitoring many Claude Code CLI agents at once (Mission Control dashboard + multi-panel terminal workspace + a WebGL "Sphere" view). The user-facing README is comprehensive on features, views, keyboard shortcuts, and troubleshooting — read it for product behavior. This file covers what an editor needs that isn't obvious from a single file.

## Commands

```bash
npm run dev          # electron-vite dev with HMR (opens the app window)
npm run build        # typecheck THEN build all three bundles into out/
npm start            # electron-vite preview (run the production build)
npm run typecheck    # tsc --noEmit for both projects (node + web)
npm run package      # build + electron-builder installers into release/
npm run package:dir  # build + unpacked app (faster; avoids Windows symlink/signing issues)
```

There is no ESLint config and no lint script — `typecheck` (strict, with `noUnusedLocals`/`noUnusedParameters`) is the only static gate. Always run `npm run typecheck` before claiming a change builds.

### Tests (smoke scripts under Electron — not a unit-test runner)

Tests are standalone `.cjs` scripts in `scripts/` that drive the **real built app** and print a `*_RESULT code=N` line (exit code `0` = pass). They are **not** wired into `package.json`, so run them directly, and **most require `npm run build` first** (they `require('../out/main/index.js')`):

```bash
npm run build && node_modules/.bin/electron scripts/boot-smoke.cjs       # app mounts, agentAPI wired, no renderer errors
npm run build && node_modules/.bin/electron scripts/workspace-smoke.cjs  # dashboard cards, previews, focus, sphere end-to-end
npm run build && node_modules/.bin/electron scripts/restart-smoke.cjs    # restart/kill lifecycle (fresh PID, old PID dead, no hang)
npx electron scripts/pty-smoke.cjs                                       # native PTY loads + spawns (no build needed)
```

`scripts/session-smoke.cjs` needs an esbuild bundle of `session-manager.ts` first (see its header comment). `scripts/capture-sphere.cjs` + `scripts/fake-agent.cjs` produce a Sphere-view screenshot. On a headless/CI box these need a display/GPU.

## Architecture

Three separately-bundled processes (electron-vite builds `main`, `preload`, `renderer` into `out/`):

- **Main** (`electron/main/`) owns **all** node-pty processes via `SessionManager`. The renderer never touches node-pty, the filesystem, or the shell.
- **Preload** (`electron/preload/index.ts`) exposes a typed `window.agentAPI` over `contextBridge` — the only renderer→main channel.
- **Renderer** (`src/`) is React + Zustand.

### IPC contract is a single source of truth — `src/types/ipc.ts`

The `IPC` channel-name constants are imported by **both** the `ipcMain` handlers (`electron/main/ipc.ts`) and the preload bridge. `AgentAPI` is the typed renderer surface. Three message directions:
- **invoke/handle** — request/response (session CRUD, settings, layout, dialogs).
- **send/on** — fire-and-forget, high-frequency (`pty:write`, `pty:resize`).
- **webContents.send → ipcRenderer.on** — push from main (`pty:data`, `pty:exit`, `session:status`, `menu:action`).

**To add an IPC method:** add the channel to `IPC`, add the method to `AgentAPI`, implement it in `ipc.ts` (main) and `preload/index.ts`, and — if it's a push event — forward the manager event in `electron/main/index.ts`.

### Event flow

`SessionManager` emits `data` / `status` / `exit` / `persist`. `electron/main/index.ts` forwards data/status/exit to the renderer and writes the store on `persist`. `src/App.tsx` subscribes via `agentAPI` and fans out: PTY `data` → `terminals.route()` (xterm) **and** `activity.ingest()` (preview/activity); `status` → `store.applyStatus()`. A 1-second tick in `App.tsx` drives time-based activity states and the sparkline sampler.

### Two renderer singletons that live OUTSIDE React/Zustand state

These exist specifically to keep high-frequency PTY output out of React (which would cause re-render storms):

1. **`src/state/terminals.ts` (`TerminalRegistry`)** — xterm.js instances keyed by session id. Each terminal's DOM element is created in plain JS (not by React) and **reparented** between visible panel slots and a hidden off-screen pool, so terminals survive layout/mode changes without being recreated — the process keeps running and scrollback is preserved. Output arriving before a terminal mounts is buffered (capped ~256 KB) and flushed on creation. **Never `fit()` a pooled terminal** (the pool's fixed 800×600 box would resize the real PTY to the wrong geometry). Components attach via `features/workspace/TerminalMount.tsx`.
2. **`src/state/sessionActivity.ts` (`SessionActivity`)** — per-session output timing, unread counts, byte/token estimates, a rolling escape-stripped preview-line buffer (for cheap dashboard/sphere previews), and a per-second sparkline history. Subscriber notifications are coalesced (~10fps). `deriveActivity()` classifies running sessions as active/waiting/idle from output timing (a heuristic, not a real read of the agent's prompt state).

`src/state/store.ts` (Zustand) holds session metadata, settings, and workspace layout, and debounce-persists layout via the `layout:set` IPC.

### Persistence — `electron/main/store.ts`

Single JSON file `agentscreens-state.json` in Electron's per-user `userData` dir. Writes debounced (250 ms); `flush()` is synchronous and runs on quit. The reader defends against corrupt/old/hand-edited state with per-field defaults. **On load, any session that was `running` is coerced to `stopped`** — PTYs are never auto-respawned at startup.

## Conventions & gotchas

- **Windows tree-kill:** stop/restart/remove/quit call `hardKillTree` (`taskkill /PID /T /F`) because node-pty/conpty misses detached grandchildren (MCP servers, daemons). `restart()` uses `killAndWait()` with a 2.5 s timeout so it can't hang on a wedged conpty.
- **PATH resolution:** `resolveExecutable` (`electron/main/spawn.ts`) resolves Windows `PATHEXT` itself because node-pty won't turn a bare `claude` into `claude.exe`. Relative command paths anchor to the **session's** cwd, not the app's. Commands are tokenized (quotes honored) and spawned **directly — never through a shell**.
- **stop vs. crash:** the `stopping` flag on a live session is how the exit handler reports `stopped` (intentional) vs. `exited` (crash). `SessionMeta` is the only thing serialized/shipped to the renderer; live PTY handles stay in main.
- **Security:** `isTrustedSender`/`isAppUrl` reject IPC from any non-renderer frame; navigation and `<webview>` are locked down (`electron/main/window.ts`); the window is `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. A strict CSP is applied **only when packaged** (skipped in dev so Vite HMR works).
- **Two TS projects:** `tsconfig.node.json` covers `electron/` + `src/types/` + the vite config; `tsconfig.web.json` covers `src/`. Shared types in `src/types/` are imported by both sides — keep them dependency-free of DOM/Node-only APIs.

## Toolchain pinning (do not bump casually)

Electron 31 / Vite 5 / electron-vite 2 are intentionally pinned for **Node 20.14**; newer versions require Node ≥ 22.12 (Electron 42's installer throws `ERR_REQUIRE_ESM` under older Node). The native PTY is `@lydell/node-pty` — an ABI-stable N-API **prebuilt** binary, so there is no native rebuild step (`npmRebuild: false`) and no Python/C++ toolchain requirement; it must stay `asarUnpack`ed (see `electron-builder.yml`).
