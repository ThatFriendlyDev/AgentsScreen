// Validates the restart/kill lifecycle fixes: restart() resolves promptly
// (no hang), spawns a fresh PID, the old PID is actually killed, and stop()
// kills the process. Uses a long-lived node process that prints its own PID.
//   node_modules/.bin/electron scripts/restart-smoke.cjs
const { app } = require('electron')
const path = require('path')

const log = (...a) => console.log('RS:', ...a)

function pidAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM' // exists but not permitted → still alive
  }
}

app.whenReady().then(async () => {
  const { SessionManager } = require(path.join(__dirname, '..', 'tmp', 'session-manager.cjs'))
  const mgr = new SessionManager('node')
  let out = ''
  mgr.on('data', (_id, d) => {
    out += d
  })

  const waitFor = (re, timeout = 9000) =>
    new Promise((res, rej) => {
      const t0 = Date.now()
      const iv = setInterval(() => {
        const m = out.match(re)
        if (m) {
          clearInterval(iv)
          res(m)
        } else if (Date.now() - t0 > timeout) {
          clearInterval(iv)
          rej(new Error('timeout waiting for ' + re))
        }
      }, 50)
    })

  const cmd = `node -e "console.log('PID='+process.pid);setInterval(()=>{},1000)"`
  const meta = mgr.create({ name: 'loop', command: cmd, cwd: process.cwd(), autoStart: true })

  try {
    const pid1 = Number((await waitFor(/PID=(\d+)/))[1])
    log('first pid', pid1, 'alive=', pidAlive(pid1))

    // --- restart: must resolve promptly and yield a new process ---
    out = ''
    const t0 = Date.now()
    await mgr.restart(meta.id)
    const restartMs = Date.now() - t0
    const pid2 = Number((await waitFor(/PID=(\d+)/))[1])
    await new Promise((r) => setTimeout(r, 900))
    const oldDead = !pidAlive(pid1)
    log('restart resolved in', restartMs, 'ms; new pid', pid2, '; old pid dead=', oldDead)

    // --- stop: must kill the live process ---
    await mgr.stop(meta.id)
    await new Promise((r) => setTimeout(r, 1300))
    const newDead = !pidAlive(pid2)
    const finalStatus = mgr.getMeta(meta.id).status
    log('after stop: status=', finalStatus, 'new pid dead=', newDead)

    mgr.killAll()
    const ok =
      pid1 > 0 &&
      pid2 > 0 &&
      pid1 !== pid2 &&
      restartMs < 6000 &&
      oldDead &&
      newDead &&
      finalStatus === 'stopped'
    console.log(
      `RS_RESULT code=${ok ? 0 : 2} pid1=${pid1} pid2=${pid2} restartMs=${restartMs} oldDead=${oldDead} newDead=${newDead} final=${finalStatus}`
    )
    setTimeout(() => app.exit(ok ? 0 : 2), 50)
  } catch (e) {
    try {
      mgr.killAll()
    } catch {
      /* ignore */
    }
    console.log('RS_RESULT code=3 ERROR ' + (e && e.message))
    setTimeout(() => app.exit(3), 50)
  }
})
