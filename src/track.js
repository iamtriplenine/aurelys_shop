// Suivi des interactions du site Aurelys (visites, clics, recherches).
// Chaque évènement est étiqueté site = 'aurelys' : les statistiques restent séparées des autres jeux / sites du serveur.
// Envoyé au serveur (si disponible) + compté aussi sur cet appareil (affichage de secours dans l'admin).
import { sendEvent } from './api.js'
import { FEATURES } from './site.js'

const KEY = 'aurelys-stats-v1'
const VID = 'aurelys-visitor'
export const KEY_SKIP = 'aurelys-skip-tracking'

const get = (k) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const set = (k, v) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* stockage indisponible */
  }
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const isSkipping = () => get(KEY_SKIP) === '1'
export const setSkipping = (on) => set(KEY_SKIP, on ? '1' : '0')

function readLocal() {
  try {
    return JSON.parse(get(KEY) || '{}')
  } catch {
    return {}
  }
}

export function track(type, extra = {}) {
  if (!FEATURES.stats || isSkipping()) return
  let vid = get(VID)
  if (!vid) {
    vid = Math.random().toString(36).slice(2) + Date.now().toString(36)
    set(VID, vid)
  }
  const day = dayKey()
  sendEvent({ site: 'aurelys', visitor: vid, type, day, ...extra })

  const st = readLocal()
  st.days = st.days || {}
  st.products = st.products || {}
  const d = (st.days[day] = st.days[day] || { visits: 0, interactions: 0, events: {} })
  d.events[type] = (d.events[type] || 0) + 1
  if (type === 'visit') d.visits += 1
  else d.interactions += 1
  if (type === 'product_click' && extra.productId) {
    const p = (st.products[extra.productId] = st.products[extra.productId] || { nom: extra.productName || '', clics: 0 })
    p.clics += 1
  }
  set(KEY, JSON.stringify(st))
}

// Même forme que les statistiques du serveur
export function localStats() {
  const st = readLocal()
  return {
    days: Object.entries(st.days || {}).map(([date, d]) => ({
      date,
      visits: d.visits,
      visitors: d.visits ? 1 : 0,
      interactions: d.interactions,
      events: d.events,
    })),
    topProducts: Object.entries(st.products || {})
      .map(([id, p]) => ({ id, nom: p.nom, clics: p.clics }))
      .sort((a, b) => b.clics - a.clics)
      .slice(0, 5),
  }
}
