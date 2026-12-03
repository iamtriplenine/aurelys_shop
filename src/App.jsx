import { useCallback, useEffect, useState } from 'react'
import { useTheme } from './theme.js'
import Menu from './Menu.jsx'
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

export default function App() {
  const { mode, accent, setAccent, toggleMode } = useTheme()
  const [shop, setShop] = useState(() => getCachedShop() || { products: [], hero: '', socials: {}, wave: '', source: 'chargement' })
  const [query, setQuery] = useState('')
  const [adminOpen, setAdminOpen] = useState(false)
  const [selected, setSelected] = useState(null) // robe ouverte en grand
  const [cart, setCart] = useState(loadCart)
  const [cartOpen, setCartOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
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
        socials={shop.socials}
        wave={shop.wave}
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
          <button type="button" className="burger" aria-label="Ouvrir le menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <span />
            <span />
            <span />
            {cartCount(cart) > 0 && <em className="burger-badge">{cartCount(cart)}</em>}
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

      <Footer socials={shop.socials} />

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
      {menuOpen && (
        <Menu
          mode={mode}
          accent={accent}
          setAccent={setAccent}
          toggleMode={toggleMode}
          count={cartCount(cart)}
          onClose={() => setMenuOpen(false)}
          onCart={() => {
            track('cart_click')
            setCartOpen(true)
          }}
        />
      )}
      {cartOpen && <Cart cart={cart} setCart={setCart} products={all} wave={shop.wave} socials={shop.socials} onClose={() => setCartOpen(false)} />}
    </>
  )
}
