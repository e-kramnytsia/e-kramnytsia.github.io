import { Link } from 'react-router-dom'
import { cart, useCart } from '../cart'

/** Кнопка «У кошик»; коли товар уже в кошику, перетворюється на посилання на кошик. */
export default function AddToCart({ id, enabled = true }: { id: string; enabled?: boolean }) {
  const ids = useCart()
  if (ids.includes(id)) {
    return (
      <Link className="btn btn--ghost-dark" to="/cart">
        ✓ У кошику: перейти
      </Link>
    )
  }
  return (
    <button type="button" className="btn btn--dark btn--button" disabled={!enabled} onClick={() => cart.add(id)}>
      🛒 У кошик
    </button>
  )
}
