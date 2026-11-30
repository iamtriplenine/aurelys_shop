import { useRef } from 'react'
import { SUPPORTS_REFRACTION, useLiquidGlass } from './glass.js'
import './glass.css'

// Petit élément en verre liquide (boutons, champs).
// Chrome / Android : vraie réfraction (comme la barre de recherche).
// iPhone / Safari : verre CSS léger — un contexte WebGL par bouton ralentirait le téléphone.
export default function Glass({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null)
  const none = useRef(null)
  useLiquidGlass(SUPPORTS_REFRACTION ? ref : none)
  return (
    <Tag ref={ref} className={`lg ${SUPPORTS_REFRACTION ? '' : 'lg-css'} ${className}`} {...rest}>
      {children}
    </Tag>
  )
}
