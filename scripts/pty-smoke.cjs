// Smoke test: verify the native PTY module loads under the Electron runtime
// (matching its ABI) and can actually spawn a process and stream output.
// Run with:  npx electron scripts/pty-smoke.cjs
const { app } = require('electron')

const MARKER = 'PTY_OK_MARKER'
let output = ''

function finish(code, msg) {
  console.log(`SMOKE_RESULT code=${code} ${msg}`)
  // Give stdout a tick to flush, then hard-exit so Electron never lingers.
  setTimeout(() => app.exit(code), 50)
}

app.whenReady().then(() => {
  let pty
  try {
    pty = require('@lydell/node-pty')
  } catch (err) {
    finish(1, `LOAD_FAILED ${err && err.message}`)
    return
  }
  if (typeof pty.spawn !== 'function') {
    finish(1, 'NO_SPAWN_EXPORT')
    return
  }
  console.log('SMOKE: module loaded, spawn is a function')

  const isWin = process.platform === 'win32'
  const file = isWin ? 'cmd.exe' : '/bin/echo'
  const args = isWin ? ['/c', 'echo', MARKER] : [MARKER]

  let proc
  try {
    proc = pty.spawn(file, args, {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: process.cwd(),
      env: process.env
    })
  } catch (err) {
    finish(1, `SPAWN_THREW ${err && err.message}`)
    return
  }

  proc.onData((d) => {
    output += d
  })
  proc.onExit(({ exitCode }) => {
    if (output.includes(MARKER)) {
      finish(0, `SUCCESS childExit=${exitCode}`)
    } else {
      finish(2, `NO_MARKER childExit=${exitCode} got=${JSON.stringify(output.slice(0, 120))}`)
    }
  })

  // Safety timeout in case nothing ever happens.
  setTimeout(() => finish(3, `TIMEOUT got=${JSON.stringify(output.slice(0, 120))}`), 10000)
})
