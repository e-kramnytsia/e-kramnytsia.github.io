import { useMemo, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { useCatalog } from '../shop'
import { site } from '../site'
import TagBar from '../components/TagBar'
import Pagination from '../components/Pagination'
import { matchTags, tagsFromParams, type Tag } from '../tags'

/** Скільки товарів на одній сторінці каталогу; якщо їх більше, з'являється пагінатор */
const PAGE_SIZE = 15

type Sort = '' | 'price-asc' | 'price-desc' | 'title'

const SORTS: [Sort, string][] = [
  ['', 'Спочатку нові'],
  ['price-asc', 'Спочатку дешевші'],
  ['price-desc', 'Спочатку дорожчі'],
  ['title', 'За назвою'],
]

interface Props {
  title: string
  text: string
  icon: string
}

export default function CatalogPage({ title, text, icon }: Props) {
  const { catalog, loading, error } = useCatalog()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cat = params.get('cat') ?? ''
  const platform = params.get('platform') ?? ''
  const sort = (params.get('sort') ?? '') as Sort
  const products = catalog?.products ?? []
  const tagKey = params.getAll('tag').join('|')
  const selectedTags = useMemo(() => tagsFromParams(params), [tagKey])

  // Умови фільтра зберігаються в адресі: працюють «Назад» і поширення посилання
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page') // інший список починаємо з першої сторінки
    setParams(next, { replace: true })
  }

  // Мітки: можна обрати кілька (?tag=7 клас&tag=Фізика)
  const toggleTag = (t: Tag) => {
    const next = new URLSearchParams(params)
    const rest = selectedTags.filter((x) => x.key !== t.key)
    next.delete('tag')
    next.delete('page')
    ;(rest.length === selectedTags.length ? [...rest, t] : rest).forEach((x) => next.append('tag', x.label))
    setParams(next, { replace: true })
  }
  const clearTags = () => {
    const next = new URLSearchParams(params)
    next.delete('tag')
    next.delete('page')
    setParams(next, { replace: true })
  }

  const categories = useMemo(() => {
    const names = [...new Set(products.map((p) => p.category))]
    const order = site.categories.map((c) => c.name)
    return names.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
  }, [products])
  const platforms = useMemo(() => [...new Set(products.flatMap((p) => p.platforms))].sort(), [products])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = products.filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!platform || p.platforms.includes(platform)) &&
        matchTags(p.tags, selectedTags) &&
        (!needle || `${p.title} ${p.short} ${p.description} ${p.category} ${p.tags.map((t) => t.label).join(' ')}`.toLowerCase().includes(needle)),
    )
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price)
    if (sort === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'uk'))
    return list
  }, [products, q, cat, platform, sort, selectedTags])

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  // Номер з адреси може бути хибним або завеликим (товарів поменшало)
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('page'))) || 1))
  const listTop = useRef<HTMLDivElement>(null)
  // Без replace: кнопка «Назад» повертає на попередню сторінку каталогу
  const goTo = (n: number) => {
    const next = new URLSearchParams(params)
    if (n > 1) next.set('page', String(n))
    else next.delete('page')
    setParams(next)
    listTop.current?.scrollIntoView()
  }

  return (
    <section className="container block">
      <p className="breadcrumbs">
        <Link to="/">Головна</Link> / {title}
      </p>
      <h1 className="block__title">
        <span aria-hidden>{icon}</span> {title}
      </h1>
      {text && <p className="lead">{text}</p>}

      <div className="filters">
        <input
          type="search"
          className="field"
          placeholder="Пошук за назвою чи описом"
          aria-label="Пошук"
          value={q}
          onChange={(e) => set('q', e.target.value)}
        />
        {platforms.length > 1 && (
          <select className="field" aria-label="Платформа" value={platform} onChange={(e) => set('platform', e.target.value)}>
            <option value="">Усі платформи</option>
            {platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
        <select className="field" aria-label="Сортування" value={sort} onChange={(e) => set('sort', e.target.value)}>
          {SORTS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <TagBar products={products} selected={selectedTags} onToggle={toggleTag} onClear={clearTags} />

      {categories.length > 1 && (
        <div className="chips" role="group" aria-label="Категорії">
          <button type="button" className={`chip ${!cat ? 'chip--on' : ''}`} aria-pressed={!cat} onClick={() => set('cat', '')}>
            Усі <span className="chip__count">{products.length}</span>
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className={`chip ${cat === c ? 'chip--on' : ''}`} aria-pressed={cat === c} onClick={() => set('cat', c)}>
              {c} <span className="chip__count">{products.filter((p) => p.category === c).length}</span>
            </button>
          ))}
        </div>
      )}

      {loading && !catalog ? (
        <p className="notice">Завантаження каталогу…</p>
      ) : error ? (
        <p className="notice notice--alert">{error}</p>
      ) : shown.length === 0 ? (
        <p className="notice">Нічого не знайдено. Спробуйте змінити пошук чи фільтри.</p>
      ) : (
        <>
          <div className="products products--paged" ref={listTop}>
            {shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => (
              <ProductCard key={p.id} product={p} currency={catalog!.settings.currency} ordersEnabled={catalog!.settings.ordersEnabled} />
            ))}
          </div>
          <Pagination page={page} pages={pages} onPage={goTo} />
        </>
      )}
    </section>
  )
}
