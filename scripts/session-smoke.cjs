// Integration test for the real SessionManager (bundled via esbuild).
// Launches an actual `claude --version` through the PTY pipeline and exercises
// the command-not-found error path. Run under Electron:
//   node_modules/.bin/esbuild electron/main/session-manager.ts --bundle \
//     --platform=node --format=cjs --external:@lydell/node-pty --outfile=tmp/session-manager.cjs
//   node_modules/.bin/electron scripts/session-smoke.cjs
const { app } = require('electron')
const path = require('path')

const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')
const log = (...a) => console.log('SM:', ...a)

app.whenReady().then(async () => {
  let SessionManager
  try {
    ;({ SessionManager } = require(path.join(__dirname, '..', 'tmp', 'session-manager.cjs')))
  } catch (e) {
    console.log('SM_RESULT code=1 REQUIRE_FAILED', e && e.message)
    return app.exit(1)
  }

  const mgr = new SessionManager('claude')
  let out = ''
  const statusLog = []
  mgr.on('data', (_id, d) => {
    out += d
  })
  mgr.on('status', (m) => {
    statusLog.push(`${m.name}:${m.status}`)
    log('status', m.name, m.status, m.errorMessage || '')
  })

  // --- Test 1: launch the real Claude Code CLI ---
  const result = await new Promise((resolve) => {
    let done = false
    const finish = (v) => {
      if (!done) {
        done = true
        resolve(v)
      }
    }
    mgr.on('exit', (_id, code) => finish({ code }))
    const meta = mgr.create({
      name: 'ver',
      command: 'claude --version',
      cwd: process.cwd(),
      autoStart: true
    })
    log('created', meta.id, 'initialStatus=', meta.status)
    setTimeout(() => finish({ code: -1, timeout: true }), 25000)
  })
  const cleanOut = strip(out).trim()
  log('claude exited', JSON.stringify(result), 'output=', JSON.stringify(cleanOut.slice(0, 100)))

  // --- Test 2: command-not-found error handling ---
  const badMeta = mgr.create({
    name: 'bad',
    command: '__no_such_command_zzz__',
    cwd: process.cwd(),
    autoStart: true
  })
  // Give an async-failure path a moment to settle, then read final state.
  await new Promise((r) => setTimeout(r, 1500))
  const badState = mgr.getMeta(badMeta.id)
  log('bad-cmd final', badState.status, JSON.stringify(badState.errorMessage))

  const versionSeen = /\d+\.\d+\.\d+/.test(cleanOut)
  const ranThenExited = statusLog.includes('ver:running') && result.code === 0
  const errorHandled =
    badState.status === 'error' || (badState.status === 'exited' && badState.exitCode !== 0)

  mgr.killAll()

  if (versionSeen && ranThenExited && errorHandled) {
    console.log('SM_RESULT code=0 SUCCESS — claude launched via PTY, version printed, errors handled')
    setTimeout(() => app.exit(0), 50)
  } else {
    console.log(
      `SM_RESULT code=2 PARTIAL versionSeen=${versionSeen} ranThenExited=${ranThenExited} errorHandled=${errorHandled}`
    )
    setTimeout(() => app.exit(2), 50)
  }
})
