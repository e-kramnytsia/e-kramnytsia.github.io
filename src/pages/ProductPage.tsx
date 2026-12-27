import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AddToCart from '../components/AddToCart'
import Downloads from '../components/Downloads'
import Price from '../components/Price'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import ShareLinks from '../components/ShareLinks'
import RichText from '../components/RichText'
import TagChips, { StatusBadges } from '../components/TagChips'
import { imgSrc, safeUrl } from '../media'
import { useCatalog } from '../shop'
import { site } from '../site'
import NotFoundPage from './NotFoundPage'

export default function ProductPage() {
  const { productId } = useParams()
  const { catalog, loading } = useCatalog()
  const [active, setActive] = useState(0)

  if (loading && !catalog) return <section className="container block"><p className="notice">Завантаження…</p></section>
  const p = catalog?.products.find((x) => x.id === productId)
  if (!catalog || !p) return <NotFoundPage />

  const catalogSection = site.sections.find((s) => s.type === 'catalog')
  const demo = safeUrl(p.demo)
  // Схожі: спершу з найбільшою кількістю спільних міток (клас, предмет), далі з тієї ж категорії
  const keys = new Set(p.tags.filter((t) => t.kind !== 'status').map((t) => t.key))
  const score = (x: typeof p) => x.tags.filter((t) => keys.has(t.key)).length * 2 + (x.category === p.category ? 1 : 0)
  const related = catalog.products
    .filter((x) => x.id !== p.id && score(x) > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3)
  const main = p.images[Math.min(active, p.images.length - 1)]

  return (
    <article className="container block">
      <p className="breadcrumbs">
        <Link to="/">Головна</Link> /{' '}
        {catalogSection && <Link to={`/${catalogSection.id}`}>{catalogSection.title}</Link>} /{' '}
        {catalogSection && <Link to={`/${catalogSection.id}?cat=${encodeURIComponent(p.category)}`}>{p.category}</Link>}
      </p>
      <div className="pdetail">
        <div className="pdetail__gallery">
          <div className="pdetail__main">
            <ProductImage key={main} images={main ? [main] : []} category={p.category} width={1200} alt={p.title} />
          </div>
          {p.images.length > 1 && (
            <ul className="pdetail__thumbs">
              {p.images.map((img, i) => (
                <li key={img}>
                  <button type="button" className={i === active ? 'on' : ''} aria-label={`Зображення ${i + 1}`} onClick={() => setActive(i)}>
                    <img src={imgSrc(img, 200)} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="pdetail__info">
          <p className="product__cat">{p.category}</p>
          <h1 className="pdetail__title">{p.title}</h1>
          <StatusBadges tags={p.tags} inline />
          <TagChips tags={p.tags} />
          {p.short && <p className="lead">{p.short}</p>}
          <dl className="facts">
            {p.platforms.length > 0 && (
              <div>
                <dt>Платформа</dt>
                <dd>{p.platforms.join(', ')}</dd>
              </div>
            )}
            {p.version && (
              <div>
                <dt>Версія</dt>
                <dd>{p.version}</dd>
              </div>
            )}
            <div>
              <dt>Отримання</dt>
              <dd>на e-mail після оплати</dd>
            </div>
          </dl>
          <Downloads id={p.id} />
          <p className="pdetail__price">
            <Price product={p} currency={catalog.settings.currency} />
          </p>
          <div className="pdetail__actions">
            <AddToCart id={p.id} enabled={catalog.settings.ordersEnabled} />
            {demo && (
              <a className="btn btn--ghost-dark" href={demo} target="_blank" rel="noreferrer noopener">
                Відкрити демо ↗
              </a>
            )}
          </div>
          {!catalog.settings.ordersEnabled && <p className="notice notice--alert">Приймання замовлень тимчасово призупинено.</p>}
          <p className="pdetail__terms">
            <Link to="/info/oplata-ta-otrymannya">Оплата і повернення</Link>
          </p>
          <ShareLinks title="Поділитися товаром" text={p.title} productId={p.id} />
        </div>
      </div>

      {p.description && (
        <section className="block">
          <h2 className="block__title">Опис</h2>
          <RichText text={p.description} />
        </section>
      )}

      {related.length > 0 && (
        <section className="block">
          <h2 className="block__title">Схожі товари</h2>
          <div className="products">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} currency={catalog.settings.currency} ordersEnabled={catalog.settings.ordersEnabled} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
