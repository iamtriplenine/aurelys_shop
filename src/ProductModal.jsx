import { useEffect, useState } from 'react'
import Glass from './Glass.jsx'
import { formatPrice } from './api.js'
import { orderText, orderUrl } from './cart.js'
import { track } from './track.js'
import './shop.css'

export default function ProductModal({ p, onClose, onAdd }) {
  const colors = p.couleurs || []
  const imgs = [...(p.images || []), ...colors.map((c) => c.image).filter(Boolean)]
  const [idx, setIdx] = useState(0)
  const [ci, setCi] = useState(colors.length ? 0 : -1)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [zoom, setZoom] = useState(null)
  const [msg, setMsg] = useState('')
  const [loadedSrc, setLoadedSrc] = useState('')
  const soldOut = p.stock === 0
  const loaded = !imgs.length || loadedSrc === imgs[idx]
  const maxQty = p.stock > 0 ? Math.min(p.stock, 10) : 10

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  function pickColor(i) {
    setCi(i)
    const k = imgs.indexOf(colors[i].image)
    if (k >= 0) setIdx(k)
  }

  function item() {
    if (p.tailles?.length && !size) {
      setMsg('Choisissez une taille.')
      return null
    }
    setMsg('')
    return { id: p.id, nom: p.nom, prix: p.prix, taille: size, couleur: ci >= 0 ? colors[ci].nom : '', qty }
  }

  function order() {
    const it = item()
    if (!it) return
    const url = orderUrl(orderText([it]))
    if (!url) return setMsg('La commande en ligne sera bientôt disponible.')
    track('order_click', { productId: p.id, productName: p.nom })
    window.open(url, '_blank', 'noopener')
  }

  function add() {
    const it = item()
    if (it) onAdd(it)
  }

  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const t = e.touches?.[0] || e
    return {
      x: Math.min(100, Math.max(0, ((t.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((t.clientY - r.top) / r.height) * 100)),
    }
  }

  return (
    <div className="sh-overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <article className="pm" role="dialog" aria-label={p.nom}>
        <button type="button" className="sh-x" aria-label="Fermer" onClick={onClose}>
          ×
        </button>

        <div className="pm-gallery">
          <div
            className={`pm-main${zoom ? ' zoomed' : ''}${loaded ? '' : ' skel'}`}
            onClick={(e) => setZoom(zoom ? null : point(e))}
            onMouseMove={(e) => zoom && setZoom(point(e))}
            onTouchMove={(e) => zoom && setZoom(point(e))}
          >
            {imgs.length ? (
              <img
                src={imgs[idx]}
                alt={p.nom}
                draggable="false"
                onLoad={() => setLoadedSrc(imgs[idx])}
                style={{
                  opacity: loaded ? 1 : 0,
                  ...(zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%`, transform: 'scale(2.4)' } : {}),
                }}
              />
            ) : (
              <div className="pm-noimg" />
            )}
          </div>
          {imgs.length > 1 && (
            <div className="pm-thumbs">
              {imgs.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Photo ${i + 1}`}
                  aria-pressed={idx === i}
                  style={{ backgroundImage: `url("${src}")` }}
                  onClick={() => {
                    setIdx(i)
                    setZoom(null)
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="pm-info">
          {p.categorie && <small>{p.categorie}</small>}
          <h2>{p.nom}</h2>
          <div className="pm-price">
            <b>{formatPrice(p.prix)}</b>
            {p.ancienPrix > p.prix && <s>{formatPrice(p.ancienPrix)}</s>}
          </div>
          {p.description && <p className="pm-desc">{p.description}</p>}
          {p.matiere && (
            <p className="pm-meta">
              <span>Matière</span> {p.matiere}
            </p>
          )}

          {p.tailles?.length > 0 && (
            <div className="pm-block">
              <span>Taille</span>
              <div className="pm-chips">
                {p.tailles.map((t) => (
                  <button key={t} type="button" aria-pressed={size === t} onClick={() => setSize(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {colors.length > 0 && (
            <div className="pm-block">
              <span>Couleur{ci >= 0 ? ` : ${colors[ci].nom}` : ''}</span>
              <div className="pm-colors">
                {colors.map((c, i) => (
                  <button
                    key={c.id || i}
                    type="button"
                    title={c.nom}
                    aria-label={c.nom}
                    aria-pressed={ci === i}
                    style={{ background: c.hex }}
                    onClick={() => pickColor(i)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="pm-block">
            <span>Quantité</span>
            <div className="pm-qty">
              <button type="button" aria-label="Moins" onClick={() => setQty(Math.max(1, qty - 1))}>
                −
              </button>
              <b>{qty}</b>
              <button type="button" aria-label="Plus" onClick={() => setQty(Math.min(maxQty, qty + 1))}>
                +
              </button>
            </div>
          </div>

          {msg && <p className="pm-msg">{msg}</p>}

          <div className="pm-actions">
            <Glass as="button" type="button" className="sh-btn" disabled={soldOut} onClick={add}>
              {soldOut ? 'Épuisé' : 'Ajouter au panier'}
            </Glass>
            <Glass as="button" type="button" className="sh-btn primary" disabled={soldOut} onClick={order}>
              Commander cet article
            </Glass>
          </div>
        </div>
      </article>
    </div>
  )
}
