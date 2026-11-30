import { useEffect, useRef, useState } from 'react'
import { formatPrice } from './api.js'
import { track } from './track.js'
import './shop.css'

export default function ProductCard({ p, onOpen }) {
  const [ci, setCi] = useState(-1)
  const colors = p.couleurs || []
  // Toutes les photos du produit (celles du produit puis celles des couleurs), sans doublon
  const slides = [...new Set([...(p.images || []), ...colors.map((c) => c.image).filter(Boolean)])]
  const img = slides[0] || ''
  const trackRef = useRef(null)
  const [cur, setCur] = useState(0) // photo affichée
  const [seen, setSeen] = useState(1) // photos déjà chargées (la courante et la suivante)

  // Glissement : on repère la photo visible, et on synchronise la pastille de couleur
  function onSlide(e) {
    const el = e.currentTarget
    const n = Math.max(0, Math.min(slides.length - 1, Math.round(el.scrollLeft / (el.clientWidth || 1))))
    if (n === cur) return
    setCur(n)
    setSeen((s) => Math.max(s, n + 1))
    setCi(colors.findIndex((c) => c.image === slides[n]))
  }

  function goTo(i) {
    const el = trackRef.current
    if (!el) return
    setSeen((s) => Math.max(s, i + 1))
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  // Masque animé tant que la photo n'est pas affichée
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!img) return setReady(true)
    const im = new Image()
    im.onload = im.onerror = () => setReady(true)
    im.src = img
  }, [img])

  return (
    <article
      className="card"
      role="button"
      tabIndex={0}
      onClick={() => {
        track('product_click', { productId: p.id, productName: p.nom })
        onOpen?.(p)
      }}
      onKeyDown={(e) => e.key === 'Enter' && onOpen?.(p)}
    >
      <div className={`img${ready ? '' : ' skel'}`}>
        {ready && slides.length > 0 && (
          <div className="slides" ref={trackRef} onScroll={onSlide}>
            {slides.map((src, i) => (
              <div key={src} className="slide" style={i <= seen ? { backgroundImage: `url("${src}")` } : undefined} />
            ))}
          </div>
        )}
        {p.nouveau && <em className="tag">Nouveau</em>}
        {ready && slides.length > 1 && (
          <div className="pager" aria-hidden="true">
            {slides.map((src, i) => (
              <i
                key={src}
                className={i === cur ? 'on' : ''}
                onClick={(e) => {
                  e.stopPropagation()
                  goTo(i)
                }}
              />
            ))}
          </div>
        )}
      </div>
      <h3>{p.nom}</h3>
      <div className="price">
        <span>{formatPrice(p.prix)}</span>
        {p.ancienPrix > p.prix && <s>{formatPrice(p.ancienPrix)}</s>}
      </div>
      {colors.length > 0 && (
        <div className="cdots">
          {colors.map((c, i) => (
            <button
              key={c.id || i}
              type="button"
              className="cdot"
              title={c.nom}
              aria-label={c.nom}
              aria-pressed={ci === i}
              style={{ background: c.hex }}
              onClick={(e) => {
                e.stopPropagation()
                setCi(i)
                const k = slides.indexOf(c.image)
                if (k >= 0) goTo(k)
              }}
            />
          ))}
        </div>
      )}
      {p.tailles?.length > 0 && <p className="sizes">{p.tailles.join(' · ')}</p>}
    </article>
  )
}

// Carte « fantôme » affichée pendant le chargement des robes
export function SkeletonCard() {
  return (
    <article className="card sk" aria-hidden="true">
      <div className="img skel" />
      <div className="sk-line" />
      <div className="sk-line short" />
    </article>
  )
}
