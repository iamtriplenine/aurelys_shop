import { SITE } from './site.js'
import { NETWORKS } from './socials.js'
import './footer.css'

const ICONS = {
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  ),
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </>
  ),
  pin: (
    <>
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.5-1.5-2-1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1-1-2z" />
    </>
  ),
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" />
    </>
  ),
  tiktok: (
    <>
      <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
      <path d="M14 3c.4 2.6 2 4.2 5 4.4" />
    </>
  ),
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4.5" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  telegram: (
    <>
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4z" />
    </>
  ),
  up: <path d="M12 19V5M5 12l7-7 7 7" />,
}

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

const YEAR = new Date().getFullYear()
const digits = (s) => String(s || '').replace(/\D/g, '')

export default function Footer({ socials: remote = {} }) {
  const contacts = [
    SITE.phone && { icon: 'phone', label: SITE.phone, href: `tel:+${digits(SITE.phone)}` },
    SITE.whatsapp && { icon: 'whatsapp', label: SITE.whatsapp, href: `https://wa.me/${digits(SITE.whatsapp)}` },
    SITE.email && { icon: 'mail', label: SITE.email, href: `mailto:${SITE.email}` },
    SITE.address && { icon: 'pin', label: SITE.address },
  ].filter(Boolean)

  // Liens réglés depuis l'admin (serveur) ; à défaut, ceux de site.js. WhatsApp passe en premier.
  const links = { whatsapp: SITE.whatsapp ? `https://wa.me/${digits(SITE.whatsapp)}` : '', ...SITE.socials, ...remote }
  const socials = NETWORKS.filter((n) => /^https?:\/\//i.test(links[n.id] || '')).map((n) => ({ id: n.id, label: n.label, href: links[n.id] }))

  return (
    <footer className="site-footer" id="contact">
      <div className="footer-decor" aria-hidden="true">
        <span className="footer-glow" data-glass-glow />
        <span className="footer-word" data-glass-text>
          AURELYS
        </span>
      </div>

      <div className="footer-card">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="footer-logo" href="#accueil">
              {SITE.name}
            </a>
            <p>{SITE.tagline}</p>
            {socials.length > 0 && (
              <div className="footer-socials">
                {socials.map((s) => (
                  <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>
                    <Icon name={s.id} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <nav className="footer-col" aria-label="Navigation du footer">
            <h3>Navigation</h3>
            <a href="#accueil">Accueil</a>
            <a href="#catalogue">Catalogue</a>
            <a href="#accueil" className="footer-top">
              <Icon name="up" /> Haut de page
            </a>
          </nav>

          {contacts.length > 0 && (
            <div className="footer-col">
              <h3>Contact</h3>
              {contacts.map((c) => {
                const inner = (
                  <>
                    <Icon name={c.icon} />
                    <span>{c.label}</span>
                  </>
                )
                return c.href ? (
                  <a key={c.icon} href={c.href} className="footer-contact">
                    {inner}
                  </a>
                ) : (
                  <p key={c.icon} className="footer-contact">
                    {inner}
                  </p>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <p className="footer-legal">
        © {YEAR} {SITE.name}. Tous droits réservés.
      </p>
    </footer>
  )
}
