import { useState } from 'react'
import Glass from './Glass.jsx'
import { FEATURES } from './site.js'
import { compressImage } from './store.js'
import { formatPrice, saveProduct, deleteProduct, setHero, saveSocials } from './api.js'
import { NETWORKS } from './socials.js'
import AdminOrders from './AdminOrders.jsx'
import AdminPay from './AdminPay.jsx'
import Stats from './Stats.jsx'
import './glass.css'
import './admin.css'

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '36', '38', '40', '42', '44', '46', 'Unique']
const CATEGORIES = ['Robe longue', 'Robe courte', 'Robe de soirée', 'Robe de cocktail', 'Robe de mariée', 'Robe casual', 'Ensemble']
const PALETTE = [
  { nom: 'Noir', hex: '#111111' },
  { nom: 'Blanc', hex: '#ffffff' },
  { nom: 'Beige', hex: '#d8c3a5' },
  { nom: 'Rouge', hex: '#d62839' },
  { nom: 'Rose', hex: '#e84a8a' },
  { nom: 'Bordeaux', hex: '#7b1e3a' },
  { nom: 'Violet', hex: '#8b3fd9' },
  { nom: 'Bleu', hex: '#2f6fed' },
  { nom: 'Vert', hex: '#2e9b5f' },
  { nom: 'Jaune', hex: '#f2c94c' },
  { nom: 'Orange', hex: '#f07a1f' },
  { nom: 'Or', hex: '#c9a24b' },
]
const MAX_PHOTOS = 6


const emptyDraft = () => ({
  nom: '',
  prix: '',
  ancienPrix: '',
  categorie: '',
  matiere: '',
  description: '',
  stock: '',
  nouveau: true,
  tailles: [],
  couleurs: [],
  images: [],
})

// Lien enregistré -> ce qu'on montre dans le champ (WhatsApp : le numéro)
const BLANK_LINKS = Object.fromEntries(NETWORKS.map((n) => [n.id, '']))
const showLinks = (s) => {
  const out = { ...BLANK_LINKS, ...s }
  const m = /wa\.me\/(\d+)/.exec(out.whatsapp || '')
  if (m) out.whatsapp = `+${m[1]}`
  return out
}

export default function AdminPanel({ products, hero, socials, wave, onChanged, onClose }) {
  const [tab, setTab] = useState(FEATURES.stats ? 'stats' : 'produits')
  const [draft, setDraft] = useState(null) // null = liste ; objet = formulaire
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [links, setLinks] = useState(() => showLinks(socials))
  const [customSize, setCustomSize] = useState('')
  const [customColor, setCustomColor] = useState({ nom: '', hex: '#c9a24b' })

  const flash = (t) => {
    setMsg(t)
    setTimeout(() => setMsg(''), 4500)
  }
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))

  /* ---------- Réseaux sociaux ---------- */
  async function saveLinks() {
    setBusy(true)
    try {
      const saved = await saveSocials(links)
      setLinks(showLinks(saved))
      await onChanged()
      flash('Liens enregistrés sur le serveur ✓')
    } catch (err) {
      flash(err?.message || 'Échec de l’enregistrement, réessayez.')
    }
    setBusy(false)
  }

  /* ---------- Accueil ---------- */
  async function pickHero(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      await setHero(await compressImage(file, 2200, 0.85))
      await onChanged()
      flash('Image d’accueil mise à jour ✓')
    } catch (err) {
      flash(err?.message || 'Image illisible, essayez une autre photo.')
    }
    setBusy(false)
  }

  async function resetHero() {
    try {
      await setHero(null)
      await onChanged()
      flash('Image par défaut rétablie')
    } catch (err) {
      flash(err?.message || 'Échec, réessayez.')
    }
  }

  /* ---------- Produit : photos, tailles, couleurs ---------- */
  async function addPhotos(e) {
    const files = [...(e.target.files || [])].slice(0, MAX_PHOTOS - draft.images.length)
    e.target.value = ''
    if (!files.length) return
    setBusy(true)
    try {
      const imgs = await Promise.all(files.map((f) => compressImage(f)))
      setDraft((d) => ({ ...d, images: [...d.images, ...imgs] }))
    } catch {
      flash('Une photo est illisible.')
    }
    setBusy(false)
  }

  const toggleSize = (s) =>
    set({ tailles: draft.tailles.includes(s) ? draft.tailles.filter((x) => x !== s) : [...draft.tailles, s] })

  function addCustomSize() {
    const s = customSize.trim().toUpperCase()
    if (s && !draft.tailles.includes(s)) set({ tailles: [...draft.tailles, s] })
    setCustomSize('')
  }

  function addColor(c) {
    if (draft.couleurs.some((x) => x.hex.toLowerCase() === c.hex.toLowerCase())) return
    set({ couleurs: [...draft.couleurs, { id: `c${Date.now()}${draft.couleurs.length}`, nom: c.nom, hex: c.hex, image: '' }] })
  }

  const patchColor = (i, patch) =>
    set({ couleurs: draft.couleurs.map((c, k) => (k === i ? { ...c, ...patch } : c)) })

  async function colorPhoto(i, e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      patchColor(i, { image: await compressImage(file) })
    } catch {
      flash('Photo illisible.')
    }
  }

  /* ---------- Enregistrer / supprimer ---------- */
  async function save() {
    const prix = Number(draft.prix)
    if (!draft.nom.trim()) return flash('Le nom est obligatoire.')
    if (!(prix > 0)) return flash('Indiquez un prix valide.')
    setBusy(true)
    const product = {
      ...draft,
      nom: draft.nom.trim(),
      prix,
      ancienPrix: Number(draft.ancienPrix) || 0,
      stock: draft.stock === '' ? null : Number(draft.stock),
    }
    try {
      await saveProduct(product)
      await onChanged()
      setDraft(null)
      flash('Produit enregistré sur le serveur ✓')
    } catch (err) {
      flash(err?.message || 'Échec de l’enregistrement, réessayez.')
    }
    setBusy(false)
  }

  async function remove(p) {
    if (!window.confirm(`Supprimer « ${p.nom} » ?`)) return
    try {
      await deleteProduct(p.id)
      await onChanged()
      flash('Produit supprimé')
    } catch (err) {
      flash(err?.message || 'Échec de la suppression, réessayez.')
    }
  }

  return (
    <div className="adm adm-page">
        <header className="adm-head">
          <h2>Admin</h2>
          <div className="adm-tabs" role="tablist">
            {[
              ...(FEATURES.stats ? [['stats', 'Statistiques']] : []),
              ['produits', 'Produits'],
              ['commandes', 'Commandes'],
              ['accueil', 'Accueil'],
              ['reseaux', 'Réseaux'],
              ['paiement', 'Paiement'],
            ].map(([id, label]) => (
              <Glass as="button"
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id)
                  setDraft(null)
                }}
              >
                {label}
              </Glass>
            ))}
          </div>
          <Glass as="button" type="button" className="adm-btn sm" onClick={onClose}>
            ← Retour au site
          </Glass>
        </header>

        <div className="adm-body">
          {msg && <p className="adm-msg">{msg}</p>}

          {/* ===== STATISTIQUES ===== */}
          {tab === 'stats' && <Stats />}

          {/* ===== ACCUEIL ===== */}
          {tab === 'accueil' && (
            <div className="adm-stack">
              <p className="adm-hint">Première image du site (page d’accueil). Format paysage conseillé.</p>
              <div className="adm-hero" style={hero ? { backgroundImage: `url("${hero}")` } : undefined}>
                {!hero && <span>Image par défaut</span>}
              </div>
              <div className="adm-row">
                <Glass as="label" className="adm-btn primary">
                  {busy ? 'Chargement…' : 'Choisir une image'}
                  <input type="file" accept="image/*" hidden onChange={pickHero} />
                </Glass>
                {hero && (
                  <Glass as="button" type="button" className="adm-btn" onClick={resetHero}>
                    Rétablir l’image par défaut
                  </Glass>
                )}
              </div>
            </div>
          )}

          {/* ===== COMMANDES ET PAIEMENT ===== */}
          {tab === 'commandes' && <AdminOrders flash={flash} />}
          {tab === 'paiement' && <AdminPay wave={wave} onChanged={onChanged} flash={flash} />}

          {/* ===== RÉSEAUX SOCIAUX ===== */}
          {tab === 'reseaux' && (
            <div className="adm-stack">
              <p className="adm-hint">
                Ces liens apparaissent en bas du site sous forme d’icônes. Laissez un champ vide pour masquer l’icône. WhatsApp : tapez juste le numéro avec l’indicatif. Les autres : collez le lien du profil ou tapez @pseudo.
              </p>
              {NETWORKS.map((n) => (
                <label className="adm-field" key={n.id}>
                  <span>{n.label}</span>
                  <input
                    type={n.id === 'whatsapp' ? 'tel' : 'text'}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={links[n.id] || ''}
                    placeholder={n.placeholder}
                    onChange={(e) => setLinks((l) => ({ ...l, [n.id]: e.target.value }))}
                  />
                </label>
              ))}
              <Glass as="button" type="button" className="adm-btn primary" disabled={busy} onClick={saveLinks}>
                {busy ? 'Enregistrement…' : 'Enregistrer les liens'}
              </Glass>
            </div>
          )}

          {/* ===== LISTE PRODUITS ===== */}
          {tab === 'produits' && !draft && (
            <div className="adm-stack">
              <Glass as="button" type="button" className="adm-btn primary" onClick={() => setDraft(emptyDraft())}>
                + Ajouter un produit
              </Glass>
              {products.length === 0 && <p className="adm-hint">Aucun produit ajouté pour l’instant.</p>}
              {products.map((p) => (
                <div className="adm-item" key={p.id}>
                  <div
                    className="adm-thumb"
                    style={(p.images?.[0] || p.couleurs?.find((c) => c.image)?.image) ? { backgroundImage: `url("${p.images?.[0] || p.couleurs.find((c) => c.image).image}")` } : undefined}
                  />
                  <div className="adm-item-txt">
                    <strong>{p.nom}</strong>
                    <span>
                      {formatPrice(p.prix)}
                      {p.tailles?.length ? ` · ${p.tailles.join(' ')}` : ''}
                    </span>
                  </div>
                  <button type="button" className="adm-btn sm" onClick={() => setDraft({ ...emptyDraft(), ...p, prix: String(p.prix), ancienPrix: p.ancienPrix || '', stock: p.stock ?? '' })}>
                    Modifier
                  </button>
                  <button type="button" className="adm-btn sm danger" onClick={() => remove(p)}>
                    Supprimer
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ===== FORMULAIRE PRODUIT ===== */}
          {tab === 'produits' && draft && (
            <div className="adm-stack">
              <h3>{draft.id ? 'Modifier le produit' : 'Nouveau produit'}</h3>

              <div className="adm-field">
                <span>Photos (la 1ʳᵉ est la principale)</span>
                <div className="adm-photos">
                  {draft.images.map((src, i) => (
                    <div className="adm-photo" key={i} style={{ backgroundImage: `url("${src}")` }}>
                      <button type="button" aria-label="Retirer" onClick={() => set({ images: draft.images.filter((_, k) => k !== i) })}>
                        ×
                      </button>
                    </div>
                  ))}
                  {draft.images.length < MAX_PHOTOS && (
                    <label className="adm-photo add">
                      +
                      <input type="file" accept="image/*" multiple hidden onChange={addPhotos} />
                    </label>
                  )}
                </div>
              </div>

              <label className="adm-field">
                <span>Nom *</span>
                <Glass className="adm-gf"><input value={draft.nom} onChange={(e) => set({ nom: e.target.value })} placeholder="Robe Aurélie" /></Glass>
              </label>

              <div className="adm-cols">
                <label className="adm-field">
                  <span>Prix (FCFA) *</span>
                  <Glass className="adm-gf"><input type="number" inputMode="numeric" min="0" value={draft.prix} onChange={(e) => set({ prix: e.target.value })} /></Glass>
                </label>
                <label className="adm-field">
                  <span>Ancien prix (promo)</span>
                  <Glass className="adm-gf"><input type="number" inputMode="numeric" min="0" value={draft.ancienPrix} onChange={(e) => set({ ancienPrix: e.target.value })} /></Glass>
                </label>
              </div>

              <div className="adm-cols">
                <label className="adm-field">
                  <span>Catégorie</span>
                  <input list="adm-cats" value={draft.categorie} onChange={(e) => set({ categorie: e.target.value })} />
                  <datalist id="adm-cats">
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label className="adm-field">
                  <span>Stock</span>
                  <input type="number" inputMode="numeric" min="0" value={draft.stock} onChange={(e) => set({ stock: e.target.value })} />
                </label>
              </div>

              <label className="adm-field">
                <span>Matière</span>
                <input value={draft.matiere} onChange={(e) => set({ matiere: e.target.value })} placeholder="Satin, coton, dentelle…" />
              </label>

              <label className="adm-field">
                <span>Description</span>
                <textarea rows="3" value={draft.description} onChange={(e) => set({ description: e.target.value })} />
              </label>

              <div className="adm-field">
                <span>Tailles</span>
                <div className="adm-chips">
                  {SIZES.concat(draft.tailles.filter((t) => !SIZES.includes(t))).map((s) => (
                    <button key={s} type="button" aria-pressed={draft.tailles.includes(s)} onClick={() => toggleSize(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="adm-row">
                  <input value={customSize} onChange={(e) => setCustomSize(e.target.value)} placeholder="Autre taille" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomSize())} />
                  <Glass as="button" type="button" className="adm-btn sm" onClick={addCustomSize}>
                    Ajouter
                  </Glass>
                </div>
              </div>

              <div className="adm-field">
                <span>Variantes de couleurs</span>
                <div className="adm-swatches">
                  {PALETTE.map((c) => (
                    <button key={c.hex} type="button" title={c.nom} aria-label={c.nom} style={{ background: c.hex }} aria-pressed={draft.couleurs.some((x) => x.hex.toLowerCase() === c.hex)} onClick={() => addColor(c)} />
                  ))}
                </div>
                <div className="adm-row">
                  <input type="color" className="adm-colorpick" value={customColor.hex} onChange={(e) => setCustomColor({ ...customColor, hex: e.target.value })} aria-label="Couleur personnalisée" />
                  <input value={customColor.nom} onChange={(e) => setCustomColor({ ...customColor, nom: e.target.value })} placeholder="Nom de la couleur" />
                  <Glass as="button" type="button" className="adm-btn sm" onClick={() => customColor.nom.trim() && (addColor({ nom: customColor.nom.trim(), hex: customColor.hex }), setCustomColor({ ...customColor, nom: '' }))}>
                    Ajouter
                  </Glass>
                </div>
                {draft.couleurs.map((c, i) => (
                  <div className="adm-color" key={c.id || i}>
                    <span className="adm-dot" style={{ background: c.hex }} />
                    <input value={c.nom} onChange={(e) => patchColor(i, { nom: e.target.value })} aria-label="Nom de la couleur" />
                    <label className="adm-photo mini" style={c.image ? { backgroundImage: `url("${c.image}")` } : undefined} title="Photo de cette couleur">
                      {!c.image && '📷'}
                      <input type="file" accept="image/*" hidden onChange={(e) => colorPhoto(i, e)} />
                    </label>
                    <button type="button" className="adm-btn sm danger" onClick={() => set({ couleurs: draft.couleurs.filter((_, k) => k !== i) })}>
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <label className="adm-check">
                <input type="checkbox" checked={draft.nouveau} onChange={(e) => set({ nouveau: e.target.checked })} />
                Afficher le badge « Nouveau »
              </label>

              <div className="adm-row end">
                <Glass as="button" type="button" className="adm-btn" onClick={() => setDraft(null)}>
                  Annuler
                </Glass>
                <Glass as="button" type="button" className="adm-btn primary" disabled={busy} onClick={save}>
                  {busy ? 'Patientez…' : 'Enregistrer'}
                </Glass>
              </div>
            </div>
          )}
        </div>
    </div>
  )
}
