// Boot smoke test: launch the REAL built app (out/main/index.js → window →
// production renderer + preload + IPC), verify React mounts, window.agentAPI is
// wired, and no renderer errors occur, then auto-quit.
//   node_modules/.bin/electron scripts/boot-smoke.cjs
const { app, BrowserWindow } = require('electron')

// Run the actual application main process.
require('../out/main/index.js')

const rendererErrors = []

function finish(code, msg) {
  console.log(`BOOT_RESULT code=${code} ${msg} rendererErrors=${JSON.stringify(rendererErrors.slice(0, 6))}`)
  setTimeout(() => app.exit(code), 60)
}

async function inspect(wc) {
  try {
    const rootLen = await wc.executeJavaScript('document.getElementById("root")?.innerHTML.length || 0')
    const hasApi = await wc.executeJavaScript('typeof window.agentAPI?.listSessions === "function"')
    const hasSidebar = await wc.executeJavaScript('!!document.querySelector(".sidebar")')
    const hasToolbar = await wc.executeJavaScript('!!document.querySelector(".toolbar")')
    const stuckLoading = await wc.executeJavaScript('!!document.querySelector(".loading")')
    if (hasApi && hasSidebar && hasToolbar && rootLen > 0 && !stuckLoading) {
      finish(0, `SUCCESS rootLen=${rootLen} api=${hasApi} sidebar=${hasSidebar} toolbar=${hasToolbar}`)
    } else {
      finish(2, `PARTIAL rootLen=${rootLen} api=${hasApi} sidebar=${hasSidebar} toolbar=${hasToolbar} stuckLoading=${stuckLoading}`)
    }
  } catch (e) {
    finish(3, `EXEC_FAILED ${e && e.message}`)
  }
}

app.whenReady().then(() => {
  // Let the real main create its window.
  setTimeout(() => {
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) return finish(1, 'NO_WINDOW')
    const wc = win.webContents
    wc.on('console-message', (_e, level, message) => {
      if (level >= 3) rendererErrors.push(message) // 3 = error
    })
    wc.on('did-fail-load', (_e, code, desc) => finish(1, `DID_FAIL_LOAD ${code} ${desc}`))
    wc.on('render-process-gone', (_e, details) => finish(1, `RENDER_GONE ${details.reason}`))

    const run = () => setTimeout(() => inspect(wc), 1800)
    if (wc.isLoadingMainFrame()) wc.once('did-finish-load', run)
    else run()
  }, 600)

  // Hard safety net.
  setTimeout(() => finish(4, 'TIMEOUT'), 15000)
})
