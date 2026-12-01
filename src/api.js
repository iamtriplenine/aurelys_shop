// Lien avec le serveur (adresse dans le fichier .env : VITE_API_URL)
// Produits, photos et image d'accueil sont enregistrés sur le serveur : visibles sur tous les téléphones.

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const ADMIN_KEY = 'aurelys-admin-code'
const CACHE_KEY = 'aurelys-shop-cache'

export function formatPrice(prix) {
  return `${Number(prix).toLocaleString('fr-FR')} FCFA`
}

/* ---------- Code admin : jamais écrit dans le site, vérifié par le serveur ---------- */

export function getAdminCode() {
  try {
    return sessionStorage.getItem(ADMIN_KEY) || ''
  } catch {
    return ''
  }
}

function setAdminCode(code) {
  try {
    if (code) sessionStorage.setItem(ADMIN_KEY, code)
    else sessionStorage.removeItem(ADMIN_KEY)
  } catch {
    /* stockage indisponible */
  }
}

// Les photos sont enregistrées avec un chemin relatif (/api/aurelys/img/12) ; le site ajoute l'adresse du serveur
const abs = (u) => (typeof u === 'string' && u.startsWith('/api/') ? BASE + u : u)
const rel = (u) => (typeof u === 'string' && BASE && u.startsWith(`${BASE}/api/`) ? u.slice(BASE.length) : u)

function normalize(p) {
  return {
    ...p,
    images: (p.images || []).map(abs),
    couleurs: (p.couleurs || []).map((c) => ({ ...c, image: c.image ? abs(c.image) : '' })),
  }
}

async function request(path, { method = 'GET', body, admin = false, timeout = 30000 } = {}) {
  if (!BASE) throw new Error('Adresse du serveur manquante (VITE_API_URL).')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const headers = {}
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (admin) headers['x-admin-code'] = getAdminCode()
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
    let data = null
    try {
      data = await res.json()
    } catch {
      /* réponse sans JSON */
    }
    if (!res.ok || data?.success === false) {
      const err = new Error(data?.message || `Erreur serveur (${res.status})`)
      err.status = res.status
      throw err
    }
    return data || {}
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Le serveur met trop de temps à répondre. Réessayez.')
    if (e instanceof TypeError) throw new Error('Connexion au serveur impossible.')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

/* ---------- Boutique (public) ---------- */

// Dernière boutique reçue du serveur : affichée tout de suite pendant que le serveur se réveille
export function getCachedShop() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (c && Array.isArray(c.products)) return { products: c.products, hero: c.hero || '', socials: c.socials || {}, wave: c.wave || '', source: 'cache' }
  } catch {
    /* ignore */
  }
  return null
}

// Renvoie { products, hero, source } ; source = 'serveur' ou 'erreur'
export async function getProducts() {
  for (let essai = 0; essai < 2; essai++) {
    try {
      const data = await request('/api/aurelys/products', { timeout: 40000 })
      const shop = {
        products: Array.isArray(data.products) ? data.products.map(normalize) : [],
        hero: data.hero ? abs(data.hero) : '',
        socials: data.socials && typeof data.socials === 'object' ? data.socials : {},
        wave: typeof data.wave === 'string' ? data.wave : '',
      }
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(shop))
      } catch {
        /* stockage indisponible */
      }
      return { ...shop, source: 'serveur' }
    } catch {
      /* on réessaie une fois (le serveur gratuit peut mettre du temps à se réveiller) */
    }
  }
  return { products: [], hero: '', socials: {}, wave: '', source: 'erreur' }
}

/* ---------- Panel admin (écrit sur le serveur) ---------- */

// Vrai si le serveur reconnaît ce code ; il est alors gardé le temps de la session
export async function checkAdmin(code) {
  if (!/^[\x20-\x7e]{4,64}$/.test(code)) return false
  setAdminCode(code)
  try {
    await request('/api/aurelys/admin/check', { method: 'POST', body: {}, admin: true, timeout: 40000 })
    return true
  } catch {
    setAdminCode('')
    return false
  }
}

// Envoie la photo (compressée) si elle est nouvelle ; renvoie le chemin enregistré sur le serveur
async function uploadImage(src) {
  if (!src) return ''
  if (!src.startsWith('data:')) return rel(src)
  const r = await request('/api/aurelys/admin/images', { method: 'POST', body: { data: src }, admin: true, timeout: 60000 })
  return r.url
}

export async function saveProduct(product) {
  const images = []
  for (const s of product.images || []) images.push(await uploadImage(s))
  const couleurs = []
  for (const c of product.couleurs || []) couleurs.push({ ...c, image: await uploadImage(c.image) })
  const body = { ...product, images, couleurs }
  delete body.id
  const r = await request(product.id ? `/api/aurelys/admin/products/${product.id}` : '/api/aurelys/admin/products', {
    method: product.id ? 'PUT' : 'POST',
    body,
    admin: true,
  })
  return normalize(r.product)
}

export async function deleteProduct(id) {
  await request(`/api/aurelys/admin/products/${id}`, { method: 'DELETE', admin: true })
}

// dataUrl = nouvelle image ; null = retour à l'image par défaut
export async function setHero(dataUrl) {
  const image = dataUrl ? await uploadImage(dataUrl) : null
  await request('/api/aurelys/admin/hero', { method: 'PUT', body: { image }, admin: true })
}

// Liens des réseaux sociaux (footer) : le serveur nettoie et renvoie les liens enregistrés
export async function saveSocials(links) {
  const r = await request('/api/aurelys/admin/socials', { method: 'PUT', body: { links }, admin: true })
  return r.socials || {}
}

/* ---------- Paiement Wave et commandes ---------- */

// Lien Wave Business du serveur, avec le montant (?amount=) remplacé par le total de la commande
export function waveUrl(link, amount) {
  try {
    const u = new URL(link)
    u.searchParams.set('amount', String(Math.round(amount)))
    return u.toString()
  } catch {
    return ''
  }
}

export async function saveWave(link) {
  const r = await request('/api/aurelys/admin/wave', { method: 'PUT', body: { link }, admin: true })
  return r.wave || ''
}

// Commandes de cette cliente : id + code secret gardés sur son appareil (pas de compte)
const ORDERS_KEY = 'aurelys-orders'
export function myOrderRefs() {
  try {
    const l = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]')
    return Array.isArray(l) ? l : []
  } catch {
    return []
  }
}
function rememberOrder(o) {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify([{ id: o.id, token: o.token }, ...myOrderRefs()].slice(0, 20)))
  } catch {
    /* stockage indisponible */
  }
}

export async function createOrder(payload) {
  const r = await request('/api/aurelys/orders', { method: 'POST', body: payload, timeout: 60000 })
  rememberOrder(r.order)
  return r.order
}

export async function lookupMyOrders() {
  const refs = myOrderRefs()
  if (!refs.length) return []
  const r = await request('/api/aurelys/orders/lookup', { method: 'POST', body: { orders: refs } })
  return r.orders || []
}

// Capture de paiement de la cliente (lisible avec le code secret de sa commande)
export const myProofUrl = (id) => {
  const ref = myOrderRefs().find((o) => o.id === id)
  return ref && BASE ? `${BASE}/api/aurelys/orders/${id}/proof?token=${ref.token}` : ''
}

export async function adminOrders() {
  const r = await request('/api/aurelys/admin/orders', { admin: true })
  return r.orders || []
}

export async function setOrderStatus(id, status) {
  const r = await request(`/api/aurelys/admin/orders/${id}`, { method: 'PUT', body: { status }, admin: true })
  return r.order
}

// Capture vue par la propriétaire (le code admin part dans l'en-tête, donc on charge l'image en « blob »)
export async function adminProofUrl(id) {
  const res = await fetch(`${BASE}/api/aurelys/admin/orders/${id}/proof`, { headers: { 'x-admin-code': getAdminCode() } })
  if (!res.ok) throw new Error('Capture introuvable.')
  return URL.createObjectURL(await res.blob())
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
  try {
    const data = await request(`/api/aurelys/stats?days=${days}`, { admin: true, timeout: 15000 })
    return Array.isArray(data.days) ? data : null
  } catch {
    return null
  }
}
