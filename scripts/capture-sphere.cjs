// Launches the real app, spins up 8 themed agent sessions, opens the Sphere
// view, centers "API Refactor Agent", and saves a real PNG screenshot.
//   node_modules/.bin/electron scripts/capture-sphere.cjs [outPath]
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
require('../out/main/index.js')

const OUT = process.argv[2] || 'C:/Users/krist/Downloads/agentscreens-sphere.png'
const ROOT = 'C:/AgentScreens'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// [name, demoDir, color, themeKey]
const AGENTS = [
  ['API Refactor Agent', 'api-service', '#5b8cff', 'api'],
  ['Frontend Builder', 'web-app', '#9ece6a', 'web'],
  ['Docs Writer', 'docs', '#7aa2f7', 'docs'],
  ['Deploy Agent', 'infra', '#e0af68', 'deploy'],
  ['Research Agent', 'research', '#bb9af7', 'research'],
  ['Code Reviewer', 'review', '#f7768e', 'review'],
  ['Test Runner', 'tests', '#73daca', 'tests'],
  ['Data Processor', 'etl', '#ff9e64', 'etl']
]

async function run(win) {
  const wc = win.webContents
  win.setMenuBarVisibility(false)
  win.setContentSize(1600, 900)

  for (const [, dir] of AGENTS) fs.mkdirSync(ROOT + '/demo/' + dir, { recursive: true })
  const payload = AGENTS.map(([name, dir, color, theme]) => ({
    name,
    color,
    cwd: ROOT + '/demo/' + dir,
    command: 'node ' + ROOT + '/scripts/fake-agent.cjs ' + theme
  }))
  const ids = await wc.executeJavaScript(
    `(async () => {
      const A = ${JSON.stringify(payload)};
      const out = [];
      for (const a of A) { const s = await window.agentAPI.createSession({ ...a, autoStart: true }); out.push(s.id); }
      return out;
    })()`,
    true
  )
  console.log('CAP created', ids.length, 'sessions')
  await sleep(2600) // let the agents print their output

  // Switch to Sphere and center the API Refactor Agent.
  await wc.executeJavaScript(
    `(() => { const b=[...document.querySelectorAll('.mode-btn')].find(x=>x.title==='Sphere'); if(b) b.click(); })()`
  )
  await sleep(900)
  await wc.executeJavaScript(
    `(() => { const it=[...document.querySelectorAll('.session-item')].find(e=>e.textContent.includes('API Refactor Agent')); if(it) it.click(); })()`
  )
  await sleep(2600) // camera ease + previews settle

  const img = await wc.capturePage()
  fs.writeFileSync(OUT, img.toPNG())
  const sz = img.getSize()
  console.log('CAP CAPTURED', OUT, sz.width + 'x' + sz.height)

  await wc.executeJavaScript(
    `Promise.all(${JSON.stringify(ids)}.map((id) => window.agentAPI.removeSession(id)))`,
    true
  )
  await sleep(400)
  setTimeout(() => app.exit(0), 150)
}

app.whenReady().then(() =>
  setTimeout(() => {
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) {
      console.log('CAP NO_WINDOW')
      return app.exit(1)
    }
    const wc = win.webContents
    const go = () => run(win).catch((e) => { console.log('CAP ERR', e && e.message); app.exit(3) })
    if (wc.isLoadingMainFrame()) wc.once('did-finish-load', () => setTimeout(go, 1500))
    else setTimeout(go, 1500)
  }, 600)
)
setTimeout(() => app.exit(4), 32000)
