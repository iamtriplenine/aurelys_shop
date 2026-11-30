import { useEffect, useState } from 'react'
import { formatPrice } from './api.js'
import { track } from './track.js'
import './shop.css'

export default function ProductCard({ p, onOpen }) {
  const [ci, setCi] = useState(-1)
  const colors = p.couleurs || []
  const img =
    (ci >= 0 && colors[ci]?.image) ||
    (p.images || [])[0] ||
    colors.find((c) => c.image)?.image ||
    ''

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
      <div className={`img${ready ? '' : ' skel'}`} style={ready && img ? { backgroundImage: `url("${img}")` } : undefined}>
        {p.nouveau && <em className="tag">Nouveau</em>}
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
                setCi(ci === i ? -1 : i)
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
