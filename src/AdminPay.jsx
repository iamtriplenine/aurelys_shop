import { useState } from 'react'
import Glass from './Glass.jsx'
import { saveWave, waveUrl } from './api.js'
import './pay.css'

// Onglet « Paiement » : lien Wave Business de la boutique
export default function AdminPay({ wave, onChanged, flash }) {
  const [link, setLink] = useState(wave || '')
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      const saved = await saveWave(link)
      setLink(saved)
      await onChanged()
      flash(saved ? 'Lien Wave enregistré sur le serveur ✓' : 'Lien Wave supprimé : le paiement est désactivé')
    } catch (err) {
      flash(err?.message || 'Échec de l’enregistrement, réessayez.')
    }
    setBusy(false)
  }

  const test = link ? waveUrl(link, 1000) : ''

  return (
    <div className="adm-stack">
      <p className="adm-hint">
        Collez ici votre lien Wave Business. À chaque commande, le site remplace automatiquement le montant à la fin du lien (<code>amount=…</code>) par le total du panier de la cliente. Tant qu’aucun lien n’est enregistré, le bouton « Payer avec Wave » n’apparaît pas.
      </p>
      <label className="adm-field">
        <span>Lien Wave Business</span>
        <input
          type="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          value={link}
          placeholder="https://pay.wave.com/m/M_ci_XXXX/c/ci/?amount=1000"
          onChange={(e) => setLink(e.target.value)}
        />
      </label>
      <div className="adm-row">
        <Glass as="button" type="button" className="adm-btn primary" disabled={busy} onClick={save}>
          {busy ? 'Enregistrement…' : 'Enregistrer le lien'}
        </Glass>
        {test && (
          <a className="adm-btn" href={test} target="_blank" rel="noopener noreferrer">
            Tester avec 1 000 FCFA
          </a>
        )}
      </div>
    </div>
  )
}
