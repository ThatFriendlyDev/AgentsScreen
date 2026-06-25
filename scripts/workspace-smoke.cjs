// End-to-end smoke for the Mission Control dashboard: boots the real built app,
// creates sessions (one producing output), then verifies the dashboard cards,
// live terminal previews, activity badges, and enlarge-to-focus all work.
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
    const ids = await wc.executeJavaScript(
      `(async () => {
        const mk = (n,c,col,auto) => window.agentAPI.createSession({name:n,command:c,autoStart:auto,color:col});
        const a = await mk('Alpha','claude','#7aa2f7',false);
        const b = await mk('Bravo','claude','#9ece6a',false);
        const c = await mk('Cosmo','claude','#bb9af7',false);
        const live = await mk('Live','node -e "setInterval(()=>console.log(\\'tick \\'+Date.now()),400)"','#e0af68',true);
        return [a.id,b.id,c.id,live.id];
      })()`,
      true
    )
    log('created', ids.length, 'sessions')

    // Ensure Dashboard mode (persisted layout from a prior run may differ).
    await wc.executeJavaScript(
      `(() => { const b=[...document.querySelectorAll(".tb-view")].find(x=>x.title==="Dashboard"); if(b) b.click(); })()`
    )
    await sleep(1400)

    const sidebarCount = await wc.executeJavaScript('document.querySelectorAll(".session-item").length')
    const cardCount = await wc.executeJavaScript('document.querySelectorAll(".session-card").length')
    const hasBadge = await wc.executeJavaScript('!!document.querySelector(".activity-badge")')
    const hasPreviewLine = await wc.executeJavaScript('!!document.querySelector(".terminal-preview .preview-line")')
    const hasActive = await wc.executeJavaScript('!!document.querySelector(".act-active")')
    log('sidebar', sidebarCount, 'cards', cardCount, 'badge', hasBadge, 'previewLine', hasPreviewLine, 'active', hasActive)

    // Enlarge the Live card (double-click) → Focus mode with a live terminal panel.
    await wc.executeJavaScript(
      `(() => { const c=[...document.querySelectorAll(".session-card")].find(e=>e.textContent.includes("Live")); if(c) c.dispatchEvent(new MouseEvent("dblclick",{bubbles:true})); })()`
    )
    await sleep(900)
    const hasPanel = await wc.executeJavaScript('!!document.querySelector(".panel")')
    const hasTerminal = await wc.executeJavaScript('!!document.querySelector(".terminal-mount .xterm")')
    // Focus-mode bug was a zero-height (collapsed) terminal — verify it has size.
    const focusTermHeight = await wc.executeJavaScript(
      '(document.querySelector(".focus-center .terminal-mount")||{}).clientHeight || 0'
    )
    log('after enlarge: panel', hasPanel, 'liveTerminal', hasTerminal, 'focusTermHeight', focusTermHeight)

    // Command palette opens.
    await wc.executeJavaScript('window.dispatchEvent(new KeyboardEvent("keydown",{key:"k",code:"KeyK",ctrlKey:true,bubbles:true}))')
    await sleep(300)
    const hasPalette = await wc.executeJavaScript('!!document.querySelector(".palette")')
    log('palette', hasPalette)
    await wc.executeJavaScript('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))')

    // Sphere view (WebGL): fibonacci globe + legend + selection terminal overlay.
    await wc.executeJavaScript(
      `(() => { const b=[...document.querySelectorAll(".tb-view")].find(x=>x.title==="Sphere"); if(b) b.click(); })()`
    )
    await sleep(2200)
    const hasCanvas = await wc.executeJavaScript('!!document.querySelector(".sphere-canvas canvas")')
    const hasLegend = await wc.executeJavaScript('!!document.querySelector(".sphere-legend")')

    // Select the running "Live" session via the sidebar → it animates to the
    // globe centre and the lower-43% terminal overlay + inspector appear.
    await wc.executeJavaScript(
      `(() => { const c=[...document.querySelectorAll(".session-item")].find(e=>e.textContent.includes("Live")); if(c) c.click(); })()`
    )
    await sleep(1400)
    const hasOverlay = await wc.executeJavaScript('!!document.querySelector(".sphere-term-overlay")')
    const hasDetails = await wc.executeJavaScript('!!document.querySelector(".details-panel")')
    const detailsName = await wc.executeJavaScript('(document.querySelector(".details-name-input")||{}).value || ""')
    const hasChart = await wc.executeJavaScript('!!document.querySelector(".activity-chart .chart-bar")')
    // Overlay hosts the real interactive terminal (running session selected).
    const overlayTerm = await wc.executeJavaScript('!!document.querySelector(".sphere-term-overlay .xterm")')
    const resizeHandles = await wc.executeJavaScript('document.querySelectorAll(".resize-handle").length')
    log('sphere: canvas', hasCanvas, 'legend', hasLegend, 'overlay', hasOverlay, 'details', hasDetails, 'detailsName', JSON.stringify(detailsName), 'chart', hasChart, 'overlayTerm', overlayTerm, 'resizeHandles', resizeHandles)

    await wc.executeJavaScript(
      `Promise.all(${JSON.stringify(ids)}.map(id => window.agentAPI.removeSession(id)))`,
      true
    )
    await sleep(400)

    const ok =
      sidebarCount >= 4 &&
      cardCount >= 4 &&
      hasBadge &&
      hasPreviewLine &&
      hasPanel &&
      hasTerminal &&
      hasPalette &&
      focusTermHeight > 120 &&
      hasCanvas &&
      hasLegend &&
      hasOverlay &&
      hasDetails &&
      detailsName.length > 0 &&
      overlayTerm &&
      resizeHandles >= 1
    finish(
      ok ? 0 : 2,
      `SUCCESS=${ok} sidebar=${sidebarCount} cards=${cardCount} badge=${hasBadge} preview=${hasPreviewLine} active=${hasActive} panel=${hasPanel} term=${hasTerminal} palette=${hasPalette} canvas=${hasCanvas} legend=${hasLegend} overlay=${hasOverlay} details=${hasDetails} detailsName=${JSON.stringify(detailsName)} chart=${hasChart} overlayTerm=${overlayTerm} resizeHandles=${resizeHandles}`
    )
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
  setTimeout(() => finish(4, 'TIMEOUT'), 28000)
})
