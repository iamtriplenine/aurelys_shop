import { useEffect, useState } from 'react'

// L'or est la couleur de base du site et ne change jamais.
// La couleur choisie (accent) s'ajoute à l'or, au blanc (mode clair) ou au noir (mode sombre).
export const COLORS = [
  { id: 'or', name: 'Or', hex: '#C9A24B' },
  { id: 'rose', name: 'Rose', hex: '#E84A8A' },
  { id: 'violet', name: 'Violet', hex: '#8B3FD9' },
  { id: 'orange', name: 'Orange', hex: '#F07A1F' },
  { id: 'rouge', name: 'Rouge', hex: '#D62839' },
  { id: 'bordeaux', name: 'Bordeaux', hex: '#7B1E3A' },
  { id: 'fuchsia', name: 'Fuchsia', hex: '#D61F9B' },
  { id: 'corail', name: 'Corail', hex: '#FF6B5E' },
  { id: 'lavande', name: 'Lavande', hex: '#A78BFA' },
  { id: 'bleu', name: 'Bleu', hex: '#2F6FED' },
  { id: 'turquoise', name: 'Turquoise', hex: '#14B8A6' },
  { id: 'vert', name: 'Vert', hex: '#2E9B5F' },
]

const KEY_MODE = 'aurelys-mode'
const KEY_ACCENT = 'aurelys-accent'

function safeGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* stockage indisponible : on ignore */
  }
}

// Choisit un texte noir ou blanc lisible sur la couleur d'accent
function readableOn(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#1a1410' : '#ffffff'
}

export function applyTheme(mode, accentId) {
  const color = COLORS.find((c) => c.id === accentId) || COLORS[0]
  const root = document.documentElement
  root.dataset.mode = mode
  root.style.setProperty('--accent', color.hex)
  root.style.setProperty('--on-accent', readableOn(color.hex))
}

function readMode() {
  const saved = safeGet(KEY_MODE)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function readAccent() {
  const saved = safeGet(KEY_ACCENT)
  return COLORS.some((c) => c.id === saved) ? saved : 'or'
}

// Appelé avant le rendu pour éviter un flash de mauvaises couleurs
export function initTheme() {
  applyTheme(readMode(), readAccent())
}

export function useTheme() {
  const [mode, setMode] = useState(readMode)
  const [accent, setAccent] = useState(readAccent)

  useEffect(() => {
    applyTheme(mode, accent)
    safeSet(KEY_MODE, mode)
    safeSet(KEY_ACCENT, accent)
  }, [mode, accent])

  return {
    mode,
    accent,
    setAccent,
    toggleMode: () => setMode((m) => (m === 'dark' ? 'light' : 'dark')),
  }
}
