// End-to-end smoke for the workspace + sphere: boots the real built app,
// creates sessions through window.agentAPI, then verifies the sidebar populates,
// a running session mounts a live terminal, and the 3D sphere canvas renders.
// Cleans up the sessions it created.
//   node_modules/.bin/electron scripts/workspace-smoke.cjs
const { app, BrowserWindow } = require('electron')

require('../out/main/index.js')

const errors = []
function finish(code, msg) {
  console.log(`WS_RESULT code=${code} ${msg} rendererErrors=${JSON.stringify(errors.slice(0, 6))}`)
  setTimeout(() => app.exit(code), 80)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function run(wc) {
  const log = (...a) => console.log('WS:', ...a)
  try {
    // Create three stopped sessions + one running (long-lived node) session.
    const ids = await wc.executeJavaScript(
      `(async () => {
        const mk = (n,c,col,auto) => window.agentAPI.createSession({name:n,command:c,autoStart:auto,color:col});
        const a = await mk('Alpha','claude','#7aa2f7',false);
        const b = await mk('Bravo','claude','#9ece6a',false);
        const c = await mk('Cosmo','claude','#bb9af7',false);
        const live = await mk('Live','node -e "setInterval(()=>{},1000)"','#e0af68',true);
        return [a.id,b.id,c.id,live.id];
      })()`,
      true
    )
    log('created', ids.length, 'sessions')
    await sleep(1200)

    const sidebarCount = await wc.executeJavaScript(
      'document.querySelectorAll(".session-item").length'
    )
    log('sidebar items', sidebarCount)

    // Ensure Grid mode (persisted layout from a prior run may differ).
    await wc.executeJavaScript(
      `(() => { const b=[...document.querySelectorAll(".mode-btn")].find(x=>x.title==="Grid"); if(b) b.click(); })()`
    )
    await sleep(300)

    // Focus the running session → it should mount a live terminal panel.
    await wc.executeJavaScript(
      `(() => { const el=[...document.querySelectorAll(".session-item")].find(e=>e.textContent.includes("Live")); if(el) el.click(); })()`
    )
    await sleep(900)
    const hasPanel = await wc.executeJavaScript('!!document.querySelector(".panel")')
    const hasTerminal = await wc.executeJavaScript(
      '!!document.querySelector(".terminal-mount .xterm")'
    )
    log('panel?', hasPanel, 'liveTerminal?', hasTerminal)

    // Switch to the 3D sphere mode → R3F canvas should mount.
    await wc.executeJavaScript(
      `(() => { const b=[...document.querySelectorAll(".mode-btn")].find(x=>x.title==="Sphere"); if(b) b.click(); })()`
    )
    await sleep(1800)
    const hasCanvas = await wc.executeJavaScript('!!document.querySelector(".sphere-wrap canvas")')
    log('sphere canvas?', hasCanvas)

    // Clean up the sessions we created (kills the live node process too).
    await wc.executeJavaScript(
      `Promise.all(${JSON.stringify(ids)}.map(id => window.agentAPI.removeSession(id)))`,
      true
    )
    await sleep(400)

    const ok = sidebarCount >= 4 && hasPanel && hasTerminal && hasCanvas
    finish(ok ? 0 : 2, `SUCCESS=${ok} sidebar=${sidebarCount} panel=${hasPanel} term=${hasTerminal} canvas=${hasCanvas}`)
  } catch (e) {
    finish(3, `EXEC_FAILED ${e && e.message}`)
  }
}

app.whenReady().then(() => {
  setTimeout(() => {
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) return finish(1, 'NO_WINDOW')
    const wc = win.webContents
    wc.on('console-message', (_e, level, message) => {
      if (level >= 3) errors.push(message)
    })
    const go = () => run(wc)
    if (wc.isLoadingMainFrame()) wc.once('did-finish-load', () => setTimeout(go, 1500))
    else setTimeout(go, 1500)
  }, 600)
  setTimeout(() => finish(4, 'TIMEOUT'), 25000)
})
