import { useEffect, useState } from 'react'
import { getServerStats } from './api.js'
import { dayKey, isSkipping, localStats, setSkipping } from './track.js'

const LABELS = {
  visit: 'Visites',
  shop_click: 'Clics « Voir la boutique »',
  product_click: 'Clics sur une robe',
  search: 'Recherches',
  cart_click: 'Clics sur le panier',
}

const fmt = (n) => Number(n || 0).toLocaleString('fr-FR')

// Une ligne par jour (même les jours sans activité)
function fillDays(rows, n) {
  const map = new Map(rows.map((r) => [r.date, r]))
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const date = dayKey(d)
    out.push({ date, visits: 0, visitors: 0, interactions: 0, events: {}, ...(map.get(date) || {}) })
  }
  return out
}

function Chart({ days }) {
  const W = 600
  const H = 180
  const pad = 24
  const max = Math.max(1, ...days.map((d) => Math.max(d.visits, d.interactions)))
  const bw = W / days.length
  const step = Math.ceil(days.length / 8)
  return (
    <svg className="st-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Activité par jour">
      <line x1="0" x2={W} y1={H - pad} y2={H - pad} stroke="currentColor" opacity="0.2" />
      {days.map((d, i) => {
        const x = i * bw + bw * 0.14
        const w = (bw * 0.72) / 2
        const h1 = (d.visits / max) * (H - pad - 8)
        const h2 = (d.interactions / max) * (H - pad - 8)
        return (
          <g key={d.date}>
            <title>{`${d.date} : ${d.visits} visites, ${d.interactions} interactions`}</title>
            <rect x={x} y={H - pad - h1} width={w} height={h1} rx="2" fill="var(--gold)" />
            <rect x={x + w} y={H - pad - h2} width={w} height={h2} rx="2" fill="var(--accent)" />
            {i % step === 0 && (
              <text x={x + w} y={H - 7} fontSize="10" textAnchor="middle" fill="currentColor" opacity="0.6">
                {d.date.slice(8)}/{d.date.slice(5, 7)}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export default function Stats() {
  const [range, setRange] = useState(14)
  const [data, setData] = useState(null)
  const [source, setSource] = useState('')
  const [skip, setSkip] = useState(isSkipping())

  useEffect(() => {
    let alive = true
    getServerStats(range).then((srv) => {
      if (!alive) return
      setSource(srv ? 'serveur' : 'local')
      setData(srv || localStats())
    })
    return () => {
      alive = false
    }
  }, [range])

  if (!data) return <p className="adm-hint">Chargement des statistiques…</p>

  const days = fillDays(data.days || [], range)
  const sum = (k) => days.reduce((a, d) => a + (d[k] || 0), 0)
  const today = days[days.length - 1]
  const byType = {}
  days.forEach((d) => Object.entries(d.events || {}).forEach(([t, n]) => (byType[t] = (byType[t] || 0) + n)))
  const types = Object.entries(byType).sort((a, b) => b[1] - a[1])
  const topMax = Math.max(1, ...types.map((t) => t[1]))

  return (
    <div className="adm-stack">
      <div className="adm-row">
        <div className="adm-chips">
          {[7, 14, 30].map((n) => (
            <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}>
              {n} jours
            </button>
          ))}
        </div>
      </div>

      {source === 'local' && (
        <p className="adm-msg">
          Serveur de statistiques non branché : seules les visites de cet appareil sont comptées.
        </p>
      )}

      <div className="st-kpis">
        <div><strong>{fmt(today.visits)}</strong><span>Visites aujourd’hui</span></div>
        <div><strong>{fmt(sum('visits'))}</strong><span>Visites ({range} j)</span></div>
        <div><strong>{fmt(sum('visitors'))}</strong><span>Visiteurs uniques (cumul/jour)</span></div>
        <div><strong>{fmt(sum('interactions'))}</strong><span>Interactions ({range} j)</span></div>
      </div>

      <div className="st-card">
        <h3>Activité par jour</h3>
        <Chart days={days} />
        <p className="st-legend">
          <i style={{ background: 'var(--gold)' }} /> Visites <i style={{ background: 'var(--accent)' }} /> Interactions
        </p>
      </div>

      <div className="st-two">
        <div className="st-card">
          <h3>Détail des interactions</h3>
          {types.length === 0 && <p className="adm-hint">Pas encore de données.</p>}
          {types.map(([t, n]) => (
            <div className="st-line" key={t}>
              <span>{LABELS[t] || t}</span>
              <b>{fmt(n)}</b>
              <em style={{ width: `${(n / topMax) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="st-card">
          <h3>Robes les plus consultées</h3>
          {(data.topProducts || []).length === 0 && <p className="adm-hint">Pas encore de données.</p>}
          {(data.topProducts || []).map((p) => (
            <div className="st-line" key={p.id}>
              <span>{p.nom || p.id}</span>
              <b>{fmt(p.clics)}</b>
              <em style={{ width: `${(p.clics / Math.max(1, data.topProducts[0].clics)) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>

      <label className="adm-check">
        <input
          type="checkbox"
          checked={skip}
          onChange={(e) => {
            setSkipping(e.target.checked)
            setSkip(e.target.checked)
          }}
        />
        Ne pas compter mes propres visites sur cet appareil
      </label>
    </div>
  )
}
