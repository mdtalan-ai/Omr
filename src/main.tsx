import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled with the app, so they also work offline.
import '@fontsource-variable/vazirmatn'
import '@fontsource-variable/instrument-sans'
import './index.css'
import App from './App'
import { initApp } from './db/sample'
import { loadSettings } from './db/settings'

// Prepare the database (and sample entries on first launch), then show the app.
// If a passcode is set, the app opens locked.
initApp().finally(async () => {
  const startLocked = !!(await loadSettings().catch(() => null))?.passHash
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App startLocked={startLocked} />
    </StrictMode>,
  )
})

// Offline: in the finished app, save its files on the device so it opens without internet.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
