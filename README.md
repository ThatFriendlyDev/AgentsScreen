# AgentScreens

A desktop app for managing multiple **Claude Code** CLI agent sessions in one
window. Each agent runs in its own interactive terminal; switch between them from
the sidebar instead of juggling terminal windows. Background sessions keep
running while hidden.

Built with **Electron · React · TypeScript · Vite · xterm.js · node-pty**.

![status: running / stopped / exited / error](https://img.shields.io/badge/sessions-running%20%C2%B7%20stopped%20%C2%B7%20exited%20%C2%B7%20error-7aa2f7)

---

## Features

- 🖥️ **Real interactive terminals** — full ANSI color, TUI prompts, `Ctrl+C`,
  resize handling, and preserved scrollback (powered by xterm.js + node-pty).
- 🧩 **Multiple sessions, one window** — each agent in its own tab; background
  sessions keep running.
- ⚙️ **Per-session config** — name, command, working directory, environment
  variables, and auto-start.
- 🔁 **Full lifecycle controls** — new, stop, restart, rename, duplicate, clear,
  copy output, open working directory, close.
- 💾 **Local persistence** — sessions and settings survive restarts; old
  sessions reappear as *stopped* and are **never** auto-restarted.
- 🔒 **Hardened** — context isolation, no node integration, sandboxed renderer,
  typed IPC preload bridge. node-pty stays in the main process.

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
3. Click **Create session**. A terminal appears and `claude` starts running.
4. Create more sessions and switch between them from the sidebar. Each keeps
   running in the background.

---

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+N` | New session |
| `Ctrl+W` | Close selected session |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous session |
| `Ctrl+Shift+X` | Stop selected session |
| `Ctrl+Shift+R` | Restart selected session |
| `F2` | Rename selected session |
| `Ctrl+Shift+D` | Duplicate selected session |
| `Ctrl+Shift+K` | Clear terminal |
| `Ctrl+Shift+U` | Copy terminal output |
| `Ctrl+Shift+O` | Open working directory |
| `Ctrl+,` | Settings |

**Inside a terminal:** `Ctrl+C` sends SIGINT to the agent. Copy/paste use
`Ctrl+Shift+C` / `Ctrl+Shift+V` (so plain `Ctrl+C` stays free for the process).
Double-click a session name in the sidebar to rename it inline.

> Note: `Ctrl+N` and `Ctrl+W` are captured by the app globally (as requested),
> so they create/close sessions rather than reaching the terminal.

---

## Project structure

```
electron/
  main/        Main process: window, session-manager (node-pty), ipc, menu, store, spawn
  preload/     Typed contextBridge API exposed as window.agentAPI
src/
  types/       Shared Session + IPC TypeScript types
  state/       zustand store + xterm.js terminal registry
  components/   React UI (Toolbar, Sidebar, TerminalArea, modals)
  styles/      Dark theme
docs/          Design spec
```

State is persisted to `agentscreens-state.json` in Electron's per-user
`userData` directory (e.g. `%APPDATA%/AgentScreens` on Windows).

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

---

## Security notes

- The renderer is sandboxed (`contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`) and can only reach the main process through the typed preload
  API — it never touches node-pty, the filesystem, or the shell directly.
- Commands are tokenized and spawned **directly** (not via an intermediate
  shell), avoiding a shell-injection surface.
- A strict Content-Security-Policy is applied to packaged builds.
