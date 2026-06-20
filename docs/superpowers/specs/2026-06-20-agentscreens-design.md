# AgentScreens — Design

**Date:** 2026-06-20
**Status:** Approved (built from the user's detailed specification)

## Goal

A desktop application for managing multiple Claude Code CLI agent sessions in a
single window. Each agent runs in its own interactive terminal tab; the user
switches between them from a sidebar instead of juggling multiple terminal
windows. Background sessions keep running while hidden.

## Stack

- **Electron** — desktop shell
- **React + TypeScript + Vite** (via **electron-vite**) — renderer + build
- **xterm.js** (`@xterm/xterm` + fit/search/web-links addons) — terminal UI
- **node-pty** — interactive PTY processes, via `@lydell/node-pty` (ABI-stable
  N-API prebuilt binaries; no native build toolchain required on Windows)
- **zustand** — renderer state
- Local JSON file in Electron's `userData` dir — persistence

### Why the node-pty fork

The target machine has no Python/MSVC build tools, so the stock `node-pty`
cannot compile against Electron's ABI, and the older
`@homebridge/node-pty-prebuilt-multiarch` has no prebuilt for this Node/Electron
ABI (and is deprecated). `@lydell/node-pty` is an API-compatible distribution
that ships ABI-stable N-API prebuilt binaries as per-platform optional
dependencies, so `npm install` works out of the box and the same binary loads
under both Node and Electron. This is the one deliberate deviation from the
requested stack.

## Architecture

```
┌─────────────────────────── Renderer (sandboxed) ───────────────────────────┐
│  React UI (Toolbar, Sidebar, TerminalArea, Modals)                          │
│  zustand store  ·  xterm.js registry (keeps background terminals alive)     │
└───────────────▲───────────────────────────────────┬────────────────────────┘
                │ window.agentAPI (typed preload)    │ pty:data / status / exit
┌───────────────┴───────────────────────────────────▼────────────────────────┐
│  Preload (contextBridge)  —  the only renderer↔main channel                 │
└───────────────▲───────────────────────────────────┬────────────────────────┘
                │ ipcMain.handle / .on               │ webContents.send
┌───────────────┴───────────────────────────────────▼────────────────────────┐
│  Main process                                                               │
│   SessionManager (owns node-pty processes, lifecycle, events)               │
│   Store (JSON persistence)   ·   Menu (accelerators)   ·   IPC handlers      │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Security boundary

`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. The
renderer never touches node-pty, the filesystem, or the shell directly — every
capability is a typed method on `window.agentAPI` backed by an IPC handler that
validates its inputs. A strict CSP is applied in packaged builds.

### Session lifecycle (main process)

`SessionManager` maps session ids to `{ meta, pty }`. Commands are tokenized and
spawned **directly** (no intermediate shell) so process lifetime and exit codes
are clean and there is no shell-injection surface. On Windows a bare `claude`
resolves to `claude.exe` via the OS PATH lookup. Status transitions:

- `running` — PTY is alive
- `stopped` — user stopped it (intentional kill) or never started
- `exited` — process exited on its own
- `error` — spawn failed (command not found / invalid cwd)

Errors are caught and surfaced on the session rather than thrown. On app
startup, persisted sessions load as `stopped`/`exited` and are **never**
auto-restarted — the user clicks Start/Restart.

### Terminal behavior (renderer)

A module-level registry holds every xterm instance. All started sessions render
a `TerminalPane` that stays mounted (hidden via CSS when inactive), so
background processes keep running and scrollback is preserved. PTY output that
arrives before a pane registers is buffered and flushed. Resize is driven by a
`ResizeObserver` per pane + an explicit fit on activation, which then reports
new dimensions to the PTY. Ctrl+C reaches the PTY (SIGINT); copy/paste use
Ctrl+Shift+C / Ctrl+Shift+V; URLs open in the system browser.

### Keyboard shortcuts

Global accelerators via the native menu: Ctrl+N (new), Ctrl+W (close),
Ctrl+Shift+X (stop), Ctrl+Shift+R (restart), F2 (rename), Ctrl+Shift+D
(duplicate), Ctrl+Shift+K (clear), Ctrl+Shift+U (copy output), Ctrl+Shift+O
(open cwd), Ctrl+, (settings). Ctrl+Tab / Ctrl+Shift+Tab cycle sessions via a
capture-phase renderer handler (more reliable than a menu accelerator for Tab).

## Persistence

A debounced JSON file (`agentscreens-state.json` in `userData`) stores session
metadata and settings. Flushed synchronously on quit.

## Folder structure

```
electron/main      — main process (session-manager, store, ipc, menu, window, spawn)
electron/preload   — typed contextBridge API
src/types          — shared Session + IPC types
src/state          — zustand store + xterm registry
src/components      — React UI
src/styles         — dark theme
```

## Out of scope (YAGNI for MVP)

Split panes, session groups, themes beyond the bundled dark theme, remote
agents, and auto-update.
