import { useEffect, useState } from 'react'
import Glass from './Glass.jsx'
import { createOrder, formatPrice, lookupMyOrders, myOrderRefs, myProofUrl, waveUrl } from './api.js'
import { cartTotal, itemKey, orderText } from './cart.js'
import { SITE } from './site.js'
import { compressImage } from './store.js'
import { track } from './track.js'
import './shop.css'
import './pay.css'

const STATUS = {
  en_attente: 'Paiement en cours de vérification',
  confirmee: 'Paiement confirmé',
  livree: 'Livrée',
  annulee: 'Annulée',
}
const CLIENT_KEY = 'aurelys-client'
const when = (d) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' })

function loadClient() {
  try {
    const c = JSON.parse(localStorage.getItem(CLIENT_KEY) || '{}')
    return { nom: c.nom || '', tel: c.tel || '', adresse: c.adresse || '' }
  } catch {
    return { nom: '', tel: '', adresse: '' }
  }
}

// Numéro WhatsApp de la boutique : celui réglé dans l'admin (onglet Réseaux, le même que dans le footer), sinon celui de site.js
function shopWhatsapp(socials) {
  const link = socials?.whatsapp || ''
  const m = /wa\.me\/(\d+)/.exec(link) || /[?&]phone=(\d+)/.exec(link)
  return m ? m[1] : String(SITE.whatsapp || '').replace(/\D/g, '')
}

export default function Cart({ cart, setCart, products, wave, socials, onClose }) {
  const [step, setStep] = useState('panier') // panier | paiement | merci | commandes
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState(loadClient)
  const [proof, setProof] = useState('') // capture du paiement (image compressée)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null) // commande qui vient d'être envoyée
  const [mine, setMine] = useState(null) // « mes commandes »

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

  useEffect(() => {
    if (step !== 'commandes') return
    let alive = true
    lookupMyOrders()
      .then((o) => alive && setMine(o))
      .catch((err) => {
        if (!alive) return
        setMine([])
        setMsg(err?.message || 'Impossible de charger vos commandes.')
      })
    return () => {
      alive = false
    }
  }, [step])

  const total = cartTotal(cart)
  const go = (s) => {
    setMsg('')
    setStep(s)
  }

  const change = (k, d) =>
    setCart(cart.map((x) => (itemKey(x) === k ? { ...x, qty: Math.max(1, Math.min(10, x.qty + d)) } : x)))
  const remove = (k) => setCart(cart.filter((x) => itemKey(x) !== k))

  // Commande principale : ouvre WhatsApp chez la propriétaire avec le message déjà écrit (articles, prix, total)
  function orderWhatsapp() {
    const num = shopWhatsapp(socials)
    if (!num) return setMsg('La commande par WhatsApp sera bientôt disponible.')
    track('order_click', { cart: cart.length, total })
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(orderText(cart))}`, '_blank', 'noopener')
  }

  function openWave() {
    const url = waveUrl(wave, total)
    if (!url) return setMsg('Le lien de paiement est indisponible pour le moment.')
    track('wave_click', { total })
    window.open(url, '_blank', 'noopener')
  }

  async function pickProof(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      setProof(await compressImage(f))
      setMsg('')
    } catch {
      setMsg('Image illisible, essayez une autre capture.')
    }
  }

  async function submit() {
    const nom = form.nom.trim()
    const tel = form.tel.trim()
    const adresse = form.adresse.trim()
    if (nom.length < 2) return setMsg('Indiquez votre nom.')
    if (tel.replace(/\D/g, '').length < 8) return setMsg('Indiquez un numéro de téléphone valide.')
    if (adresse.length < 3) return setMsg('Indiquez votre adresse de livraison.')
    if (!proof) return setMsg('Ajoutez la capture d’écran de votre paiement Wave.')
    setBusy(true)
    setMsg('')
    try {
      const o = await createOrder({
        nom,
        tel,
        adresse,
        items: cart.map(({ id, taille, couleur, qty }) => ({ id, taille, couleur, qty })),
        total,
        proof,
      })
      try {
        localStorage.setItem(CLIENT_KEY, JSON.stringify({ nom, tel, adresse }))
      } catch {
        /* stockage indisponible */
      }
      track('order_done', { total })
      setCart([])
      setProof('')
      setDone(o)
      setStep('merci')
    } catch (err) {
      setMsg(err?.message || 'Échec de l’envoi, réessayez.')
    }
    setBusy(false)
  }

  const titles = { panier: 'Panier', paiement: 'Paiement', merci: 'Commande envoyée', commandes: 'Mes commandes' }

  return (
    <div className="sh-overlay end" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="ct" role="dialog" aria-label={titles[step]}>
        <header>
          <div className="pay-title">
            {(step === 'paiement' || step === 'commandes') && (
              <button type="button" className="pay-back" aria-label="Retour" onClick={() => go('panier')}>
                ←
              </button>
            )}
            <h2>{titles[step]}</h2>
          </div>
          <button type="button" className="sh-x static" aria-label="Fermer" onClick={onClose}>
            ×
          </button>
        </header>

        {/* ===== PANIER ===== */}
        {step === 'panier' && (
          <>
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
                      <span>{[x.taille && `Taille ${x.taille}`, x.couleur].filter(Boolean).join(' · ')}</span>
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
              {myOrderRefs().length > 0 && (
                <button type="button" className="pay-link" onClick={() => go('commandes')}>
                  Voir mes commandes
                </button>
              )}
            </div>

            {cart.length > 0 && (
              <footer>
                <div className="ct-total">
                  <span>Total</span>
                  <b>{formatPrice(total)}</b>
                </div>
                {msg && <p className="pm-msg">{msg}</p>}
                <Glass as="button" type="button" className="sh-btn primary" onClick={orderWhatsapp}>
                  Commander sur WhatsApp
                </Glass>
                <p className="pay-hint center">Votre commande est déjà écrite : il ne reste qu’à appuyer sur « Envoyer » dans WhatsApp.</p>
                {wave && (
                  <Glass as="button" type="button" className="sh-btn" onClick={() => go('paiement')}>
                    Payer avec Wave
                  </Glass>
                )}
                <Glass as="button" type="button" className="sh-btn" onClick={onClose}>
                  Continuer mes achats
                </Glass>
              </footer>
            )}
          </>
        )}

        {/* ===== PAIEMENT ===== */}
        {step === 'paiement' && (
          <>
            <div className="ct-list pay">
              <div className="pay-sum">
                <span>Total à payer</span>
                <b>{formatPrice(total)}</b>
              </div>

              <p className="pay-step">1 · Vos informations</p>
              <input
                type="text"
                autoComplete="name"
                placeholder="Nom complet"
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
              />
              <input
                type="tel"
                autoComplete="tel"
                placeholder="Téléphone"
                value={form.tel}
                onChange={(e) => setForm({ ...form, tel: e.target.value })}
              />
              <input
                type="text"
                autoComplete="street-address"
                placeholder="Adresse de livraison (ville, quartier)"
                value={form.adresse}
                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
              />

              <p className="pay-step">2 · Payez avec Wave</p>
              <Glass as="button" type="button" className="sh-btn primary" onClick={openWave}>
                Payer {formatPrice(total)} avec Wave
              </Glass>
              <p className="pay-hint">Wave s’ouvre avec le montant déjà rempli. Une fois le paiement fait, revenez ici.</p>

              <p className="pay-step">3 · Capture d’écran du paiement</p>
              <label className="pay-file">
                {proof ? 'Changer la capture' : 'Ajouter la capture d’écran'}
                <input type="file" accept="image/*" hidden onChange={pickProof} />
              </label>
              {proof && <img className="pay-proof" src={proof} alt="Capture du paiement" />}
            </div>

            <footer>
              {msg && <p className="pm-msg">{msg}</p>}
              <Glass as="button" type="button" className="sh-btn primary" disabled={busy} onClick={submit}>
                {busy ? 'Envoi…' : 'Valider ma commande'}
              </Glass>
            </footer>
          </>
        )}

        {/* ===== MERCI ===== */}
        {step === 'merci' && done && (
          <>
            <div className="ct-list pay">
              <p className="pay-ok">✓</p>
              <p className="pay-big">Commande n°{done.id} envoyée</p>
              <p className="pay-hint center">
                Merci {done.nom} ! Nous vérifions votre paiement de {formatPrice(done.total)} et nous vous contactons au {done.tel} pour la livraison.
              </p>
              <p className="pay-hint center">Vous pouvez suivre cette commande dans « Mes commandes ».</p>
            </div>
            <footer>
              <Glass as="button" type="button" className="sh-btn primary" onClick={() => go('commandes')}>
                Voir mes commandes
              </Glass>
              <Glass as="button" type="button" className="sh-btn" onClick={onClose}>
                Fermer
              </Glass>
            </footer>
          </>
        )}

        {/* ===== MES COMMANDES ===== */}
        {step === 'commandes' && (
          <div className="ct-list pay">
            {msg && <p className="pm-msg">{msg}</p>}
            {mine === null && <p className="ct-empty">Chargement…</p>}
            {mine && mine.length === 0 && !msg && <p className="ct-empty">Aucune commande sur cet appareil.</p>}
            {(mine || []).map((o) => (
              <div className="mine" key={o.id}>
                <div className="mine-head">
                  <strong>Commande n°{o.id}</strong>
                  <em className={`ord-st ${o.status}`}>{STATUS[o.status]}</em>
                </div>
                <span className="mine-date">{when(o.createdAt)}</span>
                <ul>
                  {o.items.map((x, i) => (
                    <li key={i}>
                      {x.qty} × {x.nom}
                      {[x.taille && `taille ${x.taille}`, x.couleur].filter(Boolean).map((t) => ` · ${t}`)}
                    </li>
                  ))}
                </ul>
                <div className="mine-foot">
                  <b>{formatPrice(o.total)}</b>
                  {myProofUrl(o.id) && (
                    <a href={myProofUrl(o.id)} target="_blank" rel="noopener noreferrer">
                      Voir ma capture
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  )
}
