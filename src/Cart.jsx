import { useEffect, useState } from 'react'
import Glass from './Glass.jsx'
import { formatPrice } from './api.js'
import { cartTotal, itemKey, orderText, orderUrl } from './cart.js'
import { track } from './track.js'
import './shop.css'

export default function Cart({ cart, setCart, products, onClose }) {
  const [msg, setMsg] = useState('')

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

  const change = (k, d) =>
    setCart(cart.map((x) => (itemKey(x) === k ? { ...x, qty: Math.max(1, Math.min(10, x.qty + d)) } : x)))
  const remove = (k) => setCart(cart.filter((x) => itemKey(x) !== k))

  function order() {
    const url = orderUrl(orderText(cart))
    if (!url) return setMsg('La commande en ligne sera bientôt disponible.')
    track('order_click', { cart: cart.length })
    window.open(url, '_blank', 'noopener')
  }

  return (
    <div className="sh-overlay end" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="ct" role="dialog" aria-label="Panier">
        <header>
          <h2>Panier</h2>
          <button type="button" className="sh-x static" aria-label="Fermer" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="ct-list">
          {cart.length === 0 && <p className="ct-empty">Votre panier est vide.</p>}
          {cart.map((x) => {
            const k = itemKey(x)
            const p = products.find((q) => q.id === x.id)
            const img = p?.images?.[0] || p?.couleurs?.find((c) => c.image)?.image
            return (
              <div className="ct-item" key={k}>
                <div className="ct-thumb" style={img ? { backgroundImage: `url("${img}")` } : undefined} />
                <div className="ct-txt">
                  <strong>{x.nom}</strong>
                  <span>
                    {[x.taille && `Taille ${x.taille}`, x.couleur].filter(Boolean).join(' · ')}
                  </span>
                  <span>{formatPrice(x.prix * x.qty)}</span>
                  <div className="pm-qty small">
                    <button type="button" aria-label="Moins" onClick={() => change(k, -1)}>
                      −
                    </button>
                    <b>{x.qty}</b>
                    <button type="button" aria-label="Plus" onClick={() => change(k, 1)}>
                      +
                    </button>
                  </div>
                </div>
                <button type="button" className="ct-del" aria-label="Retirer" onClick={() => remove(k)}>
                  ×
                </button>
              </div>
            )
          })}
        </div>

        {cart.length > 0 && (
          <footer>
            <div className="ct-total">
              <span>Total</span>
              <b>{formatPrice(cartTotal(cart))}</b>
            </div>
            {msg && <p className="pm-msg">{msg}</p>}
            <Glass as="button" type="button" className="sh-btn primary" onClick={order}>
              Commander
            </Glass>
            <Glass as="button" type="button" className="sh-btn" onClick={onClose}>
              Continuer mes achats
            </Glass>
          </footer>
        )}
      </aside>
    </div>
  )
}
