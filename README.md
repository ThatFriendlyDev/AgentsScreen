# AgentScreens

A desktop app for running and monitoring many **Claude Code** CLI agents at once
in a single, visually rich window. See **multiple terminals simultaneously** in a
multi-panel workspace, and browse all of your agents in a rotatable **3D sphere
navigator**.

Built with **Electron · React · TypeScript · Vite · xterm.js · node-pty ·
React Three Fiber + Three.js · Zustand**.

![status: running / stopped / exited / error](https://img.shields.io/badge/sessions-running%20%C2%B7%20stopped%20%C2%B7%20exited%20%C2%B7%20error-7aa2f7)

---

## Features

- 🖥️ **Real interactive terminals** — full ANSI color, TUI prompts, `Ctrl+C`,
  resize, and preserved scrollback (xterm.js + node-pty).
- 🧩 **Multi-panel workspace** — see 2, 4, 6+ sessions at once. Switch between
  **Grid**, **Focus**, **Split**, **Overview**, and **Sphere** layout modes;
  maximize any panel temporarily. Background sessions keep running.
- 🌐 **3D sphere navigator** — every session is a glowing orb on a rotatable
  sphere; drag to rotate, hover for details, click to focus, double-click to
  enlarge. Available full-screen or as a floating mini overlay.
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
4. Click **Create session**. A panel appears and `claude` starts running.
5. Create more sessions — they tile into the workspace and appear as orbs in the
   sphere. Each keeps running in the background.

---

## Workspace modes

Switch modes from the toolbar (or the **Layout** menu / shortcuts):

- **Grid** — all open panels tiled (auto columns). The main "see everything" view.
- **Focus** — one large panel plus a filmstrip of the others; click a thumbnail
  to promote it.
- **Split** — open panels side by side as equal columns.
- **Overview** — a gallery card for *every* session; click a card to open it.
- **Sphere** — the full-screen 3D navigator.

Double-click a panel's maximize button (or use the panel menu) to temporarily
enlarge it. The sidebar lists every session; click one to bring it into the
workspace, `Ctrl`-click to multi-select.

## The 3D sphere navigator

The sphere is the signature way to browse many agents at once:

- Each session is an **orb** placed on the sphere (evenly distributed). Its color
  is the session accent; **running** orbs pulse/glow, and status is reflected in
  the glow intensity.
- **Drag** to rotate (it also auto-rotates slowly), **scroll** to zoom.
- **Hover** an orb for a details card (name, command, status, directory).
- **Click** an orb to focus that session in the workspace; **double-click** to
  open it large in Focus mode. The focused orb is ringed and highlighted.
- Use it **full-screen** (Sphere mode) or as a **floating mini overlay** in other
  modes — toggle the overlay from the toolbar sphere button.

---

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` | New session |
| `Ctrl+W` | Close focused panel |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous session |
| `Ctrl+1` … `Ctrl+9` | Focus workspace slot 1–9 |
| `Ctrl+Shift+G` / `F` / `O` | Grid / Focus / Sphere mode |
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
  state/       Zustand store + reparenting xterm.js terminal registry
  hooks/       useKeyboardShortcuts
  components/   Shared UI (Toolbar, Modal, PopMenu, Icons, StatusDot, RenameInput)
  features/
    sessions/  Sidebar, New Session + Settings modals, ColorPicker
    workspace/ Workspace, SessionPanel, TerminalMount (layout modes)
    sphere/    SphereNavigator, SessionNode, sphereLayout (React Three Fiber)
  styles/      Dark / neon theme
docs/          Design spec
```

State is persisted to `agentscreens-state.json` in Electron's per-user
`userData` directory (e.g. `%APPDATA%/AgentScreens` on Windows) — sessions,
settings, and layout (mode, open panels, focus, sphere overlay).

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

### The 3D sphere is blank or slow

The sphere uses WebGL (React Three Fiber). It needs a working GPU/WebGL context;
on a machine with WebGL disabled it may not render. It is tuned for ~10–30
sessions; with very many sessions, prefer Grid/Overview. The mini overlay runs a
second small WebGL canvas — hide it (toolbar sphere button) if you don't need it.

---

## Known limitations

- **Split mode** shows up to 4 equal columns (no draggable dividers yet) and is
  intended as a quick side-by-side; use Grid for many panels.
- The sphere uses WebGL; the full Sphere mode and the mini overlay are shown one
  at a time (never both), but each spins up its own GL context when opened.
- **Overview** cards show metadata, not live terminal previews (the live terminal
  shows when a session is opened into the workspace).
- `Ctrl+W` closes the focused **panel** (the agent keeps running); deleting a
  session is a separate, explicit action (panel menu / sidebar) and confirms when
  a process is running.
- Packaging signed installers needs Windows Developer Mode / admin (see above);
  unpacked builds work without it.
- The renderer bundle is large (Three.js); this is expected for a desktop app and
  does not affect runtime.

---

## Security notes

- The renderer is sandboxed (`contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`) and can only reach the main process through the typed preload
  API — it never touches node-pty, the filesystem, or the shell directly.
- Commands are tokenized and spawned **directly** (not via an intermediate
  shell), avoiding a shell-injection surface.
- A strict Content-Security-Policy is applied to packaged builds.
