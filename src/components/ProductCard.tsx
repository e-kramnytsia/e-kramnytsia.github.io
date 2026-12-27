import { Link } from 'react-router-dom'
import type { Product } from '../shop'
import AddToCart from './AddToCart'
import Downloads from './Downloads'
import Price from './Price'
import ProductImage from './ProductImage'
import TagChips, { StatusBadges } from './TagChips'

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
        <StatusBadges tags={p.tags} />
      </Link>
      <div className="product__body">
        <p className="product__cat">{p.category}</p>
        <h3 className="product__title">
          <Link to={`/product/${encodeURIComponent(p.id)}`}>{p.title}</Link>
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
          <Price product={p} currency={currency} />
          <AddToCart id={p.id} enabled={ordersEnabled} />
        </div>
      </div>
    </article>
  )
}
