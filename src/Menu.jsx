import { useCallback, useEffect, useState } from 'react'
import { COLORS } from './theme.js'
import './menu.css'

const SunIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

const MoonIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)

// Menu qui sort sur la droite : navigation, panier, couleur du site et mode clair / sombre
export default function Menu({ mode, accent, setAccent, toggleMode, count, onClose, onCart }) {
  const [closing, setClosing] = useState(false)

  // Ferme avec une petite animation, puis exécute éventuellement une action (ex. ouvrir le panier)
  const close = useCallback(
    (after) => {
      setClosing(true)
      setTimeout(() => {
        onClose()
        if (typeof after === 'function') after()
      }, 220)
    },
    [onClose],
  )

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [close])

  return (
    <div className={`sh-overlay end mn-bg${closing ? ' closing' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <aside className={`mn${closing ? ' closing' : ''}`} role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" className="mn-x" aria-label="Fermer le menu" onClick={() => close()}>
          ×
        </button>

        <nav className="mn-links">
          <a href="#accueil" onClick={() => close()}>
            Accueil
          </a>
          <a href="#catalogue" onClick={() => close()}>
            Catalogue
          </a>
          <a href="#contact" onClick={() => close()}>
            Contact
          </a>
        </nav>

        <div className="mn-mid">
          <button type="button" className="mn-cart" onClick={() => close(onCart)}>
            <span>Panier</span>
            <b>{count}</b>
          </button>

          <div className="mn-colors">
            <p>Couleur du site</p>
            <div className="swatches">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="swatch"
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={accent === c.id}
                  style={{ background: c.hex }}
                  onClick={() => setAccent(c.id)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mn-foot">
          <span>{mode === 'dark' ? 'Mode sombre' : 'Mode clair'}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label={mode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            onClick={toggleMode}
          >
            {mode === 'dark' ? <MoonIcon /> : <SunIcon />}
          </button>
        </div>
      </aside>
    </div>
  )
}
