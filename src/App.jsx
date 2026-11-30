import { useCallback, useEffect, useRef, useState } from 'react'
import { COLORS, useTheme } from './theme.js'
import { checkAdmin, getCachedShop, getProducts } from './api.js'
import GlassSearch from './GlassSearch.jsx'
import Footer from './Footer.jsx'
import ProductCard, { SkeletonCard } from './ProductCard.jsx'
import { track } from './track.js'
import ProductModal from './ProductModal.jsx'
import Cart from './Cart.jsx'
import { addItem, cartCount, loadCart, saveCart } from './cart.js'
import AdminPanel from './AdminPanel.jsx'
import './admin.css'


const norm = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const SunIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

const MoonIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
)

function ColorPicker({ accent, setAccent }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="picker-wrap" ref={ref}>
      <button
        type="button"
        className="icon-btn"
        aria-label="Changer la couleur du site"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="dot" />
      </button>
      {open && (
        <div className="picker" role="dialog" aria-label="Couleurs du site">
          <p>Couleur du site</p>
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="swatch"
                title={c.name}
                aria-label={c.name}
                aria-pressed={accent === c.id}
                style={{ background: c.hex }}
                onClick={() => setAccent(c.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  const { mode, accent, setAccent, toggleMode } = useTheme()
  const [shop, setShop] = useState(() => getCachedShop() || { products: [], hero: '', source: 'chargement' })
  const [query, setQuery] = useState('')
  const [adminOpen, setAdminOpen] = useState(false)
  const [selected, setSelected] = useState(null) // robe ouverte en grand
  const [cart, setCart] = useState(loadCart)
  const [cartOpen, setCartOpen] = useState(false)
  const all = shop.products // produits enregistrés sur le serveur
  const hero = shop.hero || '' // image d'accueil choisie dans le panel admin
  const visible = all.filter((p) => norm(p.nom).includes(norm(query.trim())))

  // Recharge la boutique depuis le serveur ; en cas d'erreur on garde ce qui est déjà affiché
  const load = useCallback(async () => {
    const r = await getProducts()
    setShop((prev) => (r.source === 'erreur' && prev.source !== 'chargement' ? { ...prev, source: 'cache' } : r))
  }, [])

  // Le code admin est vérifié par le serveur (touche Entrée dans la recherche)
  const tryAdmin = async (code) => {
    if (code.length < 4 || (await checkAdmin(code)) !== true) return false
    setQuery('')
    window.scrollTo(0, 0)
    setAdminOpen(true)
    return true
  }

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    saveCart(cart)
  }, [cart])

  // Une visite comptée par session
  useEffect(() => {
    try {
      if (sessionStorage.getItem('aurelys-visit')) return
      sessionStorage.setItem('aurelys-visit', '1')
    } catch {
      /* ignore */
    }
    track('visit')
  }, [])

  // Page admin : remplace tout le site
  if (adminOpen) {
    return (
      <AdminPanel
        products={all}
        hero={hero}
        onChanged={load}
        onClose={() => {
          setAdminOpen(false)
          window.scrollTo(0, 0)
        }}
      />
    )
  }

  return (
    <>
      <header className="header">
        <nav className="nav">
          <a href="#accueil">Accueil</a>
          <a href="#catalogue">Catalogue</a>
          <a href="#contact">Contact</a>
        </nav>
        <a className="brand" href="#accueil">
          Aurelys
        </a>
        <div className="tools">
          <button
            type="button"
            className="icon-btn"
            aria-label={mode === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            onClick={toggleMode}
          >
            {mode === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <ColorPicker accent={accent} setAccent={setAccent} />
          <button
            type="button"
            className="cart"
            onClick={() => {
              track('cart_click')
              setCartOpen(true)
            }}
          >
            Panier ({cartCount(cart)})
          </button>
        </div>
      </header>

      <GlassSearch
        value={query}
        onChange={setQuery}
        onSubmit={async () => {
          if (visible.length === 0 && (await tryAdmin(query.trim()))) return
          if (query.trim().length > 1) track('search', { query: query.trim().slice(0, 60) })
          document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth' })
        }}
      />

      <main>
        <section
          className="hero"
          id="accueil"
          data-glass-hero
          data-glass-src={hero || undefined}
          style={
            hero
              ? {
                  backgroundImage: `linear-gradient(to top, rgba(5, 3, 15, 0.75), rgba(5, 3, 15, 0.05) 60%), url("${hero}")`,
                }
              : undefined
          }
        >
          <div className="hero-inner">
            <h1>
              Nouvelle <span>collection</span>
            </h1>
            <p>Robes pour femmes — élégance & caractère</p>
            <a className="btn" href="#catalogue" onClick={() => track('shop_click')}>
              Voir la boutique
            </a>
          </div>
        </section>

        <section className="section" id="catalogue">
          <hr className="rule" />
          <h2 className="section-title">Nos robes</h2>
          <p>Découvrez la collection</p>
          <div className="grid">
            {visible.map((p) => (
              <ProductCard p={p} key={p.id} onOpen={setSelected} />
            ))}
            {shop.source === 'chargement' &&
              !query.trim() &&
              Array.from({ length: Math.max(4, 8 - all.length) }, (_, i) => <SkeletonCard key={`sk${i}`} />)}
          </div>
          {shop.source === 'chargement' && <p className="empty">La collection arrive, un instant…</p>}
          {shop.source === 'erreur' && all.length === 0 && (
            <p className="empty">Impossible de charger les robes pour le moment.</p>
          )}
          {shop.source === 'serveur' && all.length === 0 && (
            <p className="empty">Les nouvelles robes arrivent bientôt.</p>
          )}
          {all.length > 0 && visible.length === 0 && (
            <p className="empty">Aucune robe ne correspond à « {query} ».</p>
          )}
        </section>

      </main>

      <Footer />

      {selected && (
        <ProductModal
          p={selected}
          onClose={() => setSelected(null)}
          onAdd={(it) => {
            setCart((c) => addItem(c, it))
            track('add_to_cart', { productId: it.id, productName: it.nom })
            setSelected(null)
            setCartOpen(true)
          }}
        />
      )}
      {cartOpen && <Cart cart={cart} setCart={setCart} products={all} onClose={() => setCartOpen(false)} />}
    </>
  )
}
