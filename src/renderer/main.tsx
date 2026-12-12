import './styles/tokens.css'
import './styles/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { api } from './api'

// CSS hooks for per-platform chrome, e.g. room for the Windows caption buttons.
document.documentElement.dataset.platform = api.app.platform

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
