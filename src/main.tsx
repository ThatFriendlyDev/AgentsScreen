import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import '@xterm/xterm/css/xterm.css'
import './styles/global.css'
import './styles/dashboard.css'
import './styles/sphere.css'
import { App } from './App'

const container = document.getElementById('root')
if (!container) throw new Error('Root element #root not found')

// Note: intentionally not wrapped in <StrictMode>. Its dev-only double-mount
// would dispose and recreate every xterm.js instance, which is disruptive to
// live terminal sessions.
createRoot(container).render(<App />)
