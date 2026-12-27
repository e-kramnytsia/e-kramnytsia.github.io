import { Link } from 'react-router-dom'
import type { Product } from '../shop'
import type { Tag } from '../tags'
import AddToCart from './AddToCart'
import Downloads from './Downloads'
import Price from './Price'
import ProductImage from './ProductImage'
import TagChips, { StatusBadges } from './TagChips'

/** Мітка «Безкоштовно» на картці не показується (у фільтрі й на сторінці товару лишається) */
const isFreeTag = (t: Tag) => /^(безкоштовно|free)$/.test(t.key)

interface Props {
  product: Product
  currency: string
  ordersEnabled: boolean
}

export default function ProductCard({ product: p, currency, ordersEnabled }: Props) {
  return (
    <article className="product">
      <Link to={`/product/${encodeURIComponent(p.id)}`} className="product__media" aria-label={p.title}>
        <ProductImage images={p.images} category={p.category} alt="" />
        <StatusBadges tags={p.tags.filter((t) => !isFreeTag(t))} />
      </Link>
      <div className="product__body">
        <p className="product__cat">{p.category}</p>
        <h3 className="product__title">
          <Link to={`/product/${encodeURIComponent(p.id)}`} title={p.title}>{p.title}</Link>
        </h3>
        <TagChips tags={p.tags} />
        {p.short && <p className="product__short">{p.short}</p>}
        {p.platforms.length > 0 && (
          <ul className="tags">
            {p.platforms.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <Downloads id={p.id} />
        <div className="product__buy">
          {p.price > 0 && <Price product={p} currency={currency} />}
          <AddToCart id={p.id} enabled={ordersEnabled} />
        </div>
      </div>
    </article>
  )
}
