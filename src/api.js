// Lien avec le serveur (adresse dans le fichier .env : VITE_API_URL)
import { kvGet, kvSet } from './store.js'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

// Code à taper dans la barre de recherche pour ouvrir l'admin
export const ADMIN_CODE = '1234'

export function formatPrice(prix) {
  return `${Number(prix).toLocaleString('fr-FR')} FCFA`
}

// Renvoie { products, source } ; source = 'serveur' ou 'erreur'
export async function getProducts() {
  if (!BASE) return { products: [], source: 'erreur' }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20000)
  try {
    const res = await fetch(`${BASE}/api/aurelys/products`, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    return { products: Array.isArray(data.products) ? data.products : [], source: 'serveur' }
  } catch {
    return { products: [], source: 'erreur' }
  } finally {
    clearTimeout(timer)
  }
}

/* ---------- Panel admin : données enregistrées dans ce navigateur ----------
   Pour les partager avec toutes les visiteuses, il suffira de remplacer
   ces 5 fonctions par des appels au serveur (le reste du site ne change pas). */

export async function getLocalProducts() {
  const list = await kvGet('products')
  return Array.isArray(list) ? list : []
}

export async function saveLocalProduct(product) {
  const list = await getLocalProducts()
  const i = list.findIndex((p) => p.id === product.id)
  if (i >= 0) list[i] = product
  else list.unshift(product)
  await kvSet('products', list)
}

export async function deleteLocalProduct(id) {
  const list = await getLocalProducts()
  await kvSet('products', list.filter((p) => p.id !== id))
}

export async function getHero() {
  return (await kvGet('hero')) || ''
}

export async function setHero(dataUrl) {
  await kvSet('hero', dataUrl || null)
}

/* ---------- Statistiques (routes propres au site : /api/aurelys/...) ---------- */

// Envoi discret d'un évènement ; ignoré en silence si le serveur ne répond pas
export function sendEvent(ev) {
  if (!BASE) return
  fetch(`${BASE}/api/aurelys/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ev),
    keepalive: true,
  }).catch(() => {})
}

// Renvoie { days: [{date, visits, visitors, interactions, events}], topProducts: [{id, nom, clics}] } ou null
export async function getServerStats(days) {
  if (!BASE) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(`${BASE}/api/aurelys/stats?days=${days}`, {
      headers: { 'x-admin-code': ADMIN_CODE },
      signal: ctrl.signal,
    })
    if (!res.ok) return null
    const data = await res.json()
    return Array.isArray(data.days) ? data : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
