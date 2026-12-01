import { useCallback, useEffect, useRef, useState } from 'react'
import { adminOrders, adminProofUrl, formatPrice, setOrderStatus } from './api.js'
import './pay.css'

export const STATUS = {
  en_attente: 'À vérifier',
  confirmee: 'Paiement confirmé',
  livree: 'Livrée',
  annulee: 'Annulée',
}

const when = (d) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const digits = (s) => String(s || '').replace(/\D/g, '')

function Order({ o, onChange, flash }) {
  const [proof, setProof] = useState('')
  const [loading, setLoading] = useState(false)

  async function showProof() {
    setLoading(true)
    try {
      setProof(await adminProofUrl(o.id))
    } catch (err) {
      flash(err?.message || 'Capture introuvable.')
    }
    setLoading(false)
  }

  async function status(s) {
    try {
      onChange(await setOrderStatus(o.id, s))
      flash(`Commande n°${o.id} : ${STATUS[s].toLowerCase()}`)
    } catch (err) {
      flash(err?.message || 'Échec, réessayez.')
    }
  }

  return (
    <details className="ord">
      <summary>
        <span className="ord-id">n°{o.id}</span>
        <span className="ord-who">
          {o.nom}
          <small>{when(o.createdAt)}</small>
        </span>
        <b>{formatPrice(o.total)}</b>
        <em className={`ord-st ${o.status}`}>{STATUS[o.status]}</em>
      </summary>
      <div className="ord-body">
        <p>
          <a href={`tel:+${digits(o.tel)}`}>{o.tel}</a> ·{' '}
          <a href={`https://wa.me/${digits(o.tel)}`} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </p>
        <p>{o.adresse}</p>
        <ul>
          {o.items.map((x, i) => (
            <li key={i}>
              {x.qty} × {x.nom}
              {[x.taille && `taille ${x.taille}`, x.couleur].filter(Boolean).map((t) => ` · ${t}`)} — {formatPrice(x.prix * x.qty)}
            </li>
          ))}
        </ul>
        {proof ? (
          <a href={proof} target="_blank" rel="noopener noreferrer">
            <img className="ord-proof" src={proof} alt={`Capture du paiement, commande ${o.id}`} />
          </a>
        ) : (
          <button type="button" className="adm-btn sm" disabled={loading} onClick={showProof}>
            {loading ? 'Chargement…' : 'Voir la capture du paiement'}
          </button>
        )}
        <div className="adm-row">
          {o.status !== 'confirmee' && (
            <button type="button" className="adm-btn sm primary" onClick={() => status('confirmee')}>
              Paiement confirmé
            </button>
          )}
          {o.status !== 'livree' && (
            <button type="button" className="adm-btn sm" onClick={() => status('livree')}>
              Livrée
            </button>
          )}
          {o.status !== 'annulee' && (
            <button type="button" className="adm-btn sm danger" onClick={() => status('annulee')}>
              Annuler
            </button>
          )}
        </div>
      </div>
    </details>
  )
}

// Onglet « Commandes » : ce que les clientes ont payé et validé
export default function AdminOrders({ flash }) {
  const [orders, setOrders] = useState(null)
  const [busy, setBusy] = useState(false)
  const flashRef = useRef(flash) // évite de recharger en boucle quand le parent se redessine
  flashRef.current = flash

  const load = useCallback(async () => {
    setBusy(true)
    try {
      setOrders(await adminOrders())
    } catch (err) {
      flashRef.current(err?.message || 'Impossible de charger les commandes.')
      setOrders((o) => o || [])
    }
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="adm-stack">
      <div className="adm-row">
        <button type="button" className="adm-btn sm" disabled={busy} onClick={load}>
          {busy ? 'Chargement…' : 'Actualiser'}
        </button>
      </div>
      {orders && orders.length === 0 && <p className="adm-hint">Aucune commande pour l’instant.</p>}
      {(orders || []).map((o) => (
        <Order key={o.id} o={o} flash={flash} onChange={(n) => setOrders((l) => l.map((x) => (x.id === n.id ? n : x)))} />
      ))}
    </div>
  )
}
