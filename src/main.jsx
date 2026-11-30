import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import { initTheme } from './theme.js'
import App from './App.jsx'

initTheme()

// Pas de zoom au pincement (Safari iPhone ignore la balise viewport pour ça)
document.addEventListener('gesturestart', (e) => e.preventDefault())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
