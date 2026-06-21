# AgentScreens

A desktop app for running and monitoring many **Claude Code** CLI agents at once
in a single window. A dense **Mission Control dashboard** shows every agent as a
live card; a **multi-panel workspace** shows multiple real terminals at the same
time.

Built with **Electron · React · TypeScript · Vite · xterm.js · node-pty · Zustand ·
React Three Fiber + Three.js** (for the Sphere view).

![status: running / stopped / exited / error](https://img.shields.io/badge/sessions-running%20%C2%B7%20stopped%20%C2%B7%20exited%20%C2%B7%20error-7aa2f7)

---

## Features

- 🛰️ **Mission Control dashboard** — every session as a live card with status,
  **activity** (active / waiting / idle / errored …), a **readable live output
  preview**, unread badge, and quick actions. Click to focus, double-click to
  enlarge. Optional grouping by project.
- 🖥️ **Real interactive terminals** — full ANSI color, TUI prompts, `Ctrl+C`,
  resize, and preserved scrollback (xterm.js + node-pty).
- 🧩 **Multi-panel workspace** — see 2, 4, 6+ real terminals at once. Switch
  between **Dashboard**, **Grid** (2/3/Auto columns), **Focus**, **Split**, and
  **Logs**; maximize any panel temporarily. Background sessions keep running.
- ⌘ **Command palette** (`Ctrl+K`) — fuzzy quick actions for everything.
- 📜 **Activity log** — a chronological feed of session start/stop/exit/error.
- ⚙️ **Per-session config** — name, command, working directory, environment
  variables, auto-start, **accent color**, and **pin/favorite**.
- 🔁 **Full lifecycle controls** — new, stop, restart, rename, duplicate, clear,
  copy output, open working directory, pin, recolor, close/delete.
- 💾 **Local persistence** — sessions, settings, **and your layout** survive
  restarts; old sessions reappear as *stopped* and are **never** auto-restarted.
- 🔒 **Hardened** — context isolation, no node integration, sandboxed renderer,
  typed IPC preload bridge, sender/navigation lockdown. node-pty stays in the
  main process.

---

## Requirements

- **Node.js 18+** (developed on Node 20)
- **Claude Code** installed and on your `PATH` (the `claude` command). Verify:

  ```bash
  claude --version
  ```

No Python or C/C++ build tools are required — the native PTY module ships as an
ABI-stable N-API prebuilt binary (`@lydell/node-pty`), so it loads under both
Node and Electron without any rebuild step.

---

## Install

```bash
npm install
```

## Run in development

```bash
npm run dev
```

This launches the Electron app with Vite HMR for the UI. The app window opens
automatically.

## Build

Type-check and produce the production bundles:

```bash
npm run build
```

Preview the production build locally:

```bash
npm start
```

Package distributable installers (Windows `.exe` / NSIS + portable, macOS
`.dmg`, Linux `AppImage`) into `release/`:

```bash
npm run package        # full installers
npm run package:dir    # unpacked app folder (faster, for testing)
```

Other scripts:

```bash
npm run typecheck      # tsc --noEmit for main + renderer
```

---

## Creating a Claude session

1. Click **New** (or press **Ctrl+N**).
2. Fill in the modal:
   - **Session name** — optional; defaults to the command name.
   - **Command** — defaults to `claude`. Examples:
     - `claude`
     - `claude --dangerously-skip-permissions`
     - `claude code`
   - **Working directory** — Browse… to pick a folder, or leave blank for your
     home directory.
   - **Environment variables** — optional `KEY` / `value` pairs.
   - **Start immediately** — checked by default.
3. Choose **Open as** (current view / add to workspace / background only), an
   accent color, and whether to **Start immediately**.
4. Click **Create session**. `claude` starts and appears as a card in the
   Dashboard (and a panel if you chose to add it to the workspace).
5. Create more sessions — each keeps running in the background and shows up live
   in Mission Control.

---

## Views

Switch views from the toolbar (or the **Layout** menu / shortcuts):

- **Dashboard** (Mission Control) — a responsive grid of live cards, one per
  session: status, activity, command, working dir, last-active, unread badge, a
  readable live output preview, and quick actions. **Click** a card to focus the
  session; **double-click** to enlarge it into Focus. Filter chips
  (All / Running / Waiting / Errored / Pinned), search, and an optional
  **Group by project** toggle. This is the main "which agent needs me?" view.
- **Grid** — tiled real interactive terminals; choose **2 / 3 / Auto** columns.
- **Focus** — one large interactive terminal plus a rail of readable previews of
  the other sessions; click a preview to switch.
- **Split** — up to four terminals as equal side-by-side columns.
- **Sphere** — a real **WebGL** globe (React Three Fiber) with readable live
  terminal cards orbiting it. **Drag** to rotate, **scroll** to zoom, **click** a
  card to select (the camera eases it to front and the details panel updates),
  **double-click** to open its terminal, and **click empty space to deselect**.
  Sub-modes **Full Sphere / Front Hemisphere / Orbit Ring**. A right-hand
  **Session Details** panel shows the selected session's PID, command, working
  dir, started/last-activity, status, estimated tokens, an activity sparkline,
  and a live output log with quick actions.
- **Logs** — a chronological feed of lifecycle events (created / started /
  stopped / exited / error) across all sessions; click a row to focus it.

Maximize a panel temporarily from its title bar. The sidebar lists every session
with its activity, unread badge, and short working dir — click to select,
double-click to enlarge, right-click for a context menu.

### Activity states

Each running session is classified from its output timing: **active** (just
produced output), **waiting** (paused — likely waiting for input), or **idle**
(quiet for a while). Stopped / exited / errored come from the process status.
These show on cards and sidebar rows so you can tell at a glance which agent to
look at next.

---

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` | New session |
| `Ctrl+W` | Close focused panel |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous session |
| `Ctrl+K` | Command palette |
| `Ctrl+1` … `Ctrl+9` | Focus workspace slot 1–9 |
| `Ctrl+Shift+G` / `F` / `O` | Grid / Focus / Dashboard view |
| `Ctrl+Shift+X` | Stop focused session |
| `Ctrl+Shift+R` | Restart focused session |
| `F2` | Rename focused session |
| `Ctrl+Shift+D` | Duplicate focused session |
| `Ctrl+Shift+K` | Clear terminal |
| `Ctrl+Shift+U` | Copy terminal output |
| `Ctrl+Shift+E` | Open working directory |
| `Ctrl+,` | Settings |

**Inside a terminal:** `Ctrl+C` sends SIGINT to the agent. Copy/paste use
`Ctrl+Shift+C` / `Ctrl+Shift+V` (so plain `Ctrl+C` stays free for the process).
Double-click a session name (sidebar or panel) to rename it inline.

> Note: `Ctrl+N` and `Ctrl+W` are captured by the app globally, so they
> create/close rather than reaching the terminal.

---

## Project structure

```
electron/
  main/        Main process: window, session-manager (node-pty), ipc, menu, store, spawn
  preload/     Typed contextBridge API exposed as window.agentAPI
src/
  types/       Shared types: session, workspace layout, IPC contracts
  state/       Zustand store, reparenting xterm.js registry, activity/output buffer
  hooks/       useKeyboardShortcuts
  components/   Shared UI (Toolbar, Modal, PopMenu, ContextMenu, CommandPalette, Icons…)
  features/
    sessions/  Sidebar, New Session + Settings modals, ColorPicker
    dashboard/ Mission Control: DashboardView, SessionCard, TerminalPreview, ActivityBadge
    workspace/ Grid/Focus/Split workspaces, SessionPanel, TerminalMount
    sphere/    WebGL Sphere (R3F): SphereView, SphereScene, SessionNode, CameraRig,
               SpherePanel, SessionDetails, ActivityChart
    logs/      Activity log view
  styles/      Dark / neon theme
docs/          Design spec
```

State is persisted to `agentscreens-state.json` in Electron's per-user
`userData` directory (e.g. `%APPDATA%/AgentScreens` on Windows) — sessions,
settings, and layout (view mode, open panels, focus, grid columns).

### How terminals stay alive across layouts

Each session's xterm.js terminal is created once and its DOM element is
**reparented** between panel slots and a hidden pool as you change modes or move
panels. The process keeps running and scrollback is preserved — terminals are
never torn down just because the layout changed.

---

## Troubleshooting

### "Command not found: claude"

The session shows a red **error** status with this message when `claude` is not
on the `PATH` that the app inherits.

- Confirm Claude Code is installed: run `claude --version` in a normal terminal.
- If it works in your terminal but not in AgentScreens, the app may have been
  launched with a different `PATH`. Try launching AgentScreens from a terminal
  where `claude` works, or set the **Command** to the **full path** to the
  executable, e.g. `C:\Users\you\.local\bin\claude.exe`.
- You can also add a `PATH` entry via the session's **Environment variables**.

### The terminal is blank / nothing happens

- Check the session status dot. If it's amber (**exited**) the process ended —
  click **Restart**.
- If it's grey (**stopped**) it hasn't started — click **Start**.

### `npm install` fails to build a native module

It shouldn't — this project uses prebuilt PTY binaries and sets
`npmRebuild: false` for packaging. If you forked it to use vanilla `node-pty`,
you would then need Python + C++ build tools and `electron-rebuild`.

### Packaging fails with "Cannot create symbolic link … required privilege"

This is an `electron-builder` environment issue on Windows, not a project bug.
Extracting its `winCodeSign` tool (used for signing installers) needs the
symlink-creation privilege. `npm run package:dir` still produces a runnable
app at `release/win-unpacked/AgentScreens.exe` with the native PTY module
correctly unpacked. To build the signed NSIS/portable installers, either enable
**Windows Developer Mode** (Settings → For developers) or run the terminal as
Administrator so the symlinks can be created.

### Use a newer Electron / Vite?

The toolchain is intentionally pinned (Electron 31, Vite 5, electron-vite 2)
because the machine runs **Node 20.14**. The latest versions require Node
≥ 22.12 (Electron 42's installer uses an ESM-only dependency that throws
`ERR_REQUIRE_ESM` under older Node). Upgrade Node first if you want to bump them.

### Resize looks off after toggling fullscreen

Switch sessions once (the terminal re-fits on activation), or resize the window
slightly. Each terminal re-fits via a `ResizeObserver`.

### A dashboard card shows "waiting for output…"

The preview shows the session's recent output. A session that hasn't printed
anything yet (or a quiet TUI) will show this until it produces output. The
preview is a readable text tail (not a pixel-perfect mirror of a full-screen
TUI); open the session in Grid/Focus for the exact interactive terminal.

---

## Known limitations

- Dashboard **previews are a text tail** (last lines of output), not a
  pixel-perfect mirror of a full-screen TUI — open Grid/Focus for the exact
  interactive terminal. This keeps previews cheap with many sessions.
- **Split mode** shows up to 4 equal columns (no draggable dividers yet); use
  Grid for many panels.
- The **Sphere** view needs a working WebGL context (GPU); panels are readable DOM
  (drei `Html`) over the WebGL globe. Three.js makes the renderer bundle larger —
  expected for a desktop app, no runtime impact.
- "Waiting for input" is a heuristic from output inactivity, not a true read on
  the agent's prompt state.
- `Ctrl+W` closes the focused **panel** (the agent keeps running); deleting a
  session is a separate, explicit action (card/sidebar menu) and confirms when a
  process is running.
- Packaging signed installers needs Windows Developer Mode / admin (see above);
  unpacked builds work without it.

---

## Security notes

- The renderer is sandboxed (`contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`) and can only reach the main process through the typed preload
  API — it never touches node-pty, the filesystem, or the shell directly.
- Commands are tokenized and spawned **directly** (not via an intermediate
  shell), avoiding a shell-injection surface.
- A strict Content-Security-Policy is applied to packaged builds.
