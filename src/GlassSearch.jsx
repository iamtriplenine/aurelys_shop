import { useRef } from 'react'
import { useLiquidGlass } from './glass.js'
import './glass.css'

export default function GlassSearch({ value, onChange, onSubmit }) {
  const ref = useRef(null)
  useLiquidGlass(ref)

  return (
    <form
      className="glass-search lg"
      ref={ref}
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.()
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Rechercher une robe…"
        aria-label="Rechercher une robe"
        enterKeyHint="search"
        autoComplete="off"
      />
    </form>
  )
}
