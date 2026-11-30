// Panier (enregistré sur l'appareil) + préparation de la commande
import { SITE } from './site.js'
import { formatPrice } from './api.js'

const KEY = 'aurelys-cart'

export function loadCart() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(c) ? c : []
  } catch {
    return []
  }
}

export function saveCart(cart) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cart))
  } catch {
    /* stockage indisponible */
  }
}

export const itemKey = (it) => `${it.id}|${it.taille}|${it.couleur}`

export function addItem(cart, it) {
  const k = itemKey(it)
  if (!cart.some((x) => itemKey(x) === k)) return [...cart, it]
  return cart.map((x) => (itemKey(x) === k ? { ...x, qty: x.qty + it.qty } : x))
}

export const cartCount = (cart) => cart.reduce((a, x) => a + x.qty, 0)
export const cartTotal = (cart) => cart.reduce((a, x) => a + x.qty * x.prix, 0)

export function orderText(items) {
  const lines = items.map(
    (x) =>
      `• ${x.nom}${x.taille ? ` — taille ${x.taille}` : ''}${x.couleur ? ` — ${x.couleur}` : ''} × ${x.qty} — ${formatPrice(x.prix * x.qty)}`,
  )
  return `Bonjour ${SITE.name}, je souhaite commander :\n${lines.join('\n')}\n\nTotal : ${formatPrice(cartTotal(items))}`
}

// Lien WhatsApp (ou e-mail à défaut) avec la commande déjà écrite ; null si rien n'est renseigné dans site.js
export function orderUrl(text) {
  const num = String(SITE.whatsapp || '').replace(/\D/g, '')
  if (num) return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
  if (SITE.email) return `mailto:${SITE.email}?subject=${encodeURIComponent('Commande ' + SITE.name)}&body=${encodeURIComponent(text)}`
  return null
}
