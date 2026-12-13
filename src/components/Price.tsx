import { formatPrice, type Product } from '../shop'

export default function Price({ product, currency }: { product: Product; currency: string }) {
  return (
    <span className="price">
      <span className="price__now">{formatPrice(product.price, currency)}</span>
      {product.oldPrice && <s className="price__old">{formatPrice(product.oldPrice, currency)}</s>}
    </span>
  )
}
