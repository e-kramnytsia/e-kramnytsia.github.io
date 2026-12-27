import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { site } from '../site'
import { useCart } from '../cart'
import { useCatalog } from '../shop'
import { pagesOf } from '../contentPages'
import { buildInfo } from '../build'
import ShareLinks from './ShareLinks'
import ThemeSwitcher from './ThemeSwitcher'

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const ids = useCart()
  const { catalog } = useCatalog()
  const s = catalog?.settings
  const shopName = s?.shopName ?? site.shopName
  const tagline = s?.tagline ?? site.tagline
  const infoPages = site.sections.filter((x) => x.type === 'pages').flatMap((x) => pagesOf(x.id))

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    document.title = shopName
  }, [shopName])

  return (
    <div className="page">
      <header className="header">
        <div className="container header__inner">
          <Link to="/" className="logo">
            <img className="logo__mark" src="./logo.svg" alt="" />
            <span>
              <span className="logo__title">{shopName}</span>
              {tagline && <span className="logo__school">{tagline}</span>}
            </span>
          </Link>
          <button className="menu-toggle" aria-expanded={menuOpen} aria-label="Меню" onClick={() => setMenuOpen((v) => !v)}>
            ☰
          </button>
          <nav className={`nav ${menuOpen ? 'nav--open' : ''}`}>
            {site.sections.map((x) => (
              <NavLink key={x.id} to={`/${x.id}`} className="nav__link">
                {x.menu}
              </NavLink>
            ))}
          </nav>
          <Link to="/cart" className="cart-link" aria-label={`Кошик, товарів: ${ids.length}`}>
            <span aria-hidden>🛒</span> Кошик
            {ids.length > 0 && <span className="cart-link__count">{ids.length}</span>}
          </Link>
          <ThemeSwitcher />
        </div>
      </header>
      {catalog?.demo && (
        <div className="demo-bar">
          Демо-режим: показано приклад каталогу. Підключіть свою Google Таблицю (docs/ТАБЛИЦЯ.md), і тут з'являться ваші товари.
        </div>
      )}
      <main className="main">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <footer className="footer">
        <div className="container footer__grid">
          <div>
            <p className="footer__name">{shopName}</p>
            {s?.about && <p>{s.about}</p>}
          </div>
          <div>
            <p className="footer__name">Контакти</p>
            {s?.contactEmail && (
              <p>
                <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a>
              </p>
            )}
            {s?.phone && (
              <p>
                <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a>
              </p>
            )}
            {s?.telegram && (
              <p>
                <a href={/^https?:/.test(s.telegram) ? s.telegram : `https://t.me/${s.telegram.replace(/^@/, '')}`} target="_blank" rel="noreferrer">
                  Telegram
                </a>
              </p>
            )}
          </div>
          {infoPages.length > 0 && (
            <div>
              <p className="footer__name">Інформація</p>
              {infoPages.map((p) => (
                <p key={`${p.section}/${p.id}`}>
                  <Link to={`/${p.section}/${p.id}`}>{p.title}</Link>
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="container">
          <ShareLinks title="Поділитися крамницею" text={shopName} />
          <div className="footer__bottom">
            <p className="footer__copy">
              © {new Date().getFullYear()} {shopName}
            </p>
            <p className="footer__build" title="Версія сайту, дата й час збірки (за Києвом)">
              {buildInfo}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
