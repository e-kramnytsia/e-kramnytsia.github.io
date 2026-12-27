import { Link } from 'react-router-dom'
import { site } from '../site'
import { useCatalog } from '../shop'
import { mostDownloaded, useDownloads } from '../downloads'
import ProductCard from '../components/ProductCard'
import TagBar from '../components/TagBar'

const POPULAR_LIMIT = 8

export default function HomePage() {
  const { catalog, loading, error } = useCatalog()
  const downloads = useDownloads()
  const products = catalog?.products ?? []
  const popular = downloads.counts ? mostDownloaded(products, downloads.counts, POPULAR_LIMIT) : []
  // Поки числа завантажуються, тримаємо місце, щоб «Нові надходження» не стрибали вниз
  const popularPending = !downloads.counts && downloads.loading
  const catalogSection = site.sections.find((s) => s.type === 'catalog')
  const counts = new Map<string, number>()
  products.forEach((p) => counts.set(p.category, (counts.get(p.category) ?? 0) + 1))
  // Спершу категорії з site.json (у вашому порядку), потім ті, що з'явилися лише в таблиці
  const cats = [
    ...site.categories.filter((c) => counts.has(c.name)),
    ...[...counts.keys()].filter((n) => !site.categories.some((c) => c.name === n)).map((name) => ({ name, icon: '📦', text: '' })),
  ]

  return (
    <>
      <section className="hero">
        <div className="container hero__wrap">
          <div className="hero__inner reveal">
            <p className="hero__eyebrow">{catalog?.settings.tagline ?? site.tagline}</p>
            <h1 className="hero__title">{site.heroTitle}</h1>
            <p className="hero__text">{site.heroText}</p>
            <div className="hero__actions">
              {site.heroButtons.map((b, i) => (
                <Link key={b.link} to={`/${b.link}`} className={`btn ${i === 0 ? 'btn--primary' : 'btn--ghost'}`}>
                  {b.text}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {catalogSection && <TagBar products={products} />}

      {cats.length > 0 && catalogSection && (
        <section className="container block">
          <h2 className="block__title">Категорії</h2>
          <div className="cards">
            {cats.map((c) => (
              <Link key={c.name} to={`/${catalogSection.id}?cat=${encodeURIComponent(c.name)}`} className="card reveal">
                <span className="card__icon" aria-hidden>{c.icon}</span>
                <h3 className="card__title">{c.name}</h3>
                {c.text && <p className="card__text">{c.text}</p>}
                <span className="card__more">{counts.get(c.name)} шт. →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {products.length > 0 && (popular.length > 0 || popularPending) && (
        <section className="container block" aria-busy={popularPending}>
          <h2 className="block__title">Найпопулярніше</h2>
          <div className="products">
            {popularPending
              ? Array.from({ length: Math.min(POPULAR_LIMIT, products.length) }, (_, i) => <div key={i} className="product product--pending" aria-hidden />)
              : popular.map((p) => (
                  <ProductCard key={p.id} product={p} currency={catalog!.settings.currency} ordersEnabled={catalog!.settings.ordersEnabled} />
                ))}
          </div>
        </section>
      )}

      <section className="container block">
        <h2 className="block__title">Нові надходження</h2>
        {loading && !catalog ? (
          <p className="notice">Завантаження каталогу…</p>
        ) : error ? (
          <p className="notice notice--alert">{error}</p>
        ) : products.length === 0 ? (
          <p className="notice">Товарів поки немає.</p>
        ) : (
          <>
            <div className="products">
              {products.slice(0, 9).map((p) => (
                <ProductCard key={p.id} product={p} currency={catalog!.settings.currency} ordersEnabled={catalog!.settings.ordersEnabled} />
              ))}
            </div>
            {catalogSection && (
              <p className="center">
                <Link to={`/${catalogSection.id}`} className="btn btn--dark">
                  Увесь каталог ({products.length})
                </Link>
              </p>
            )}
          </>
        )}
      </section>

      {site.steps.length > 0 && (
        <section className="container block">
          <h2 className="block__title">Як купити</h2>
          <ol className="steps">
            {site.steps.map((step, i) => (
              <li key={step.title} className="step reveal" style={{ animationDelay: `${150 + i * 90}ms` }}>
                <span className="step__num">{i + 1}</span>
                <div>
                  <h3 className="step__title">{step.title}</h3>
                  <p className="step__text">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}
