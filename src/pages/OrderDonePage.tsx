import { Link, Navigate } from 'react-router-dom'
import { formatPrice, useCatalog, type OrderResult } from '../shop'
import { site } from '../site'

function lastOrder(): (OrderResult & { email: string }) | null {
  try {
    return JSON.parse(sessionStorage.getItem('shop-last-order') ?? 'null')
  } catch {
    return null
  }
}

export default function OrderDonePage() {
  const order = lastOrder()
  const { catalog } = useCatalog()
  if (!order) return <Navigate to="/" replace />
  const currency = catalog?.settings.currency ?? 'грн'
  const catalogSection = site.sections.find((s) => s.type === 'catalog')
  const after = catalog?.settings.afterOrder

  return (
    <section className="container block article">
      <h1 className="block__title">✅ Дякуємо! Замовлення прийнято</h1>
      <p className="lead">
        Номер замовлення: <strong>{order.number}</strong>
      </p>
      <ul className="cartlist cartlist--plain">
        {order.items.map((i) => (
          <li key={i.id} className="cartitem cartitem--simple">
            <span className="cartitem__main">{i.title}</span>
            <span className="cartitem__price">{formatPrice(i.price, currency)}</span>
          </li>
        ))}
      </ul>
      <p className="cart-total">
        Разом: <strong>{formatPrice(order.total, currency)}</strong>
      </p>
      <div className="notice">
        <p>
          <strong>Що далі:</strong> ми надішлемо реквізити для оплати на <strong>{order.email}</strong>. Перевірте також папку «Спам».
          Після оплати надішліть у відповідь на цей лист скріншот або квитанцію, і ми відправимо вам товар. Якщо лист вам не надійшов, надішліть лист на 
          адресу <strong>axel.zel.eve@gmail.com</strong>, в темі вкажіть "Замовлення", в листі вкажіть назву товару та адресу, на яку надіслати товар або реквізити для оплати, якщо товар не безкоштовний.
        </p>
        {after && <p style={{ whiteSpace: 'pre-line' }}>{after}</p>}
      </div>
      <p>
        {catalogSection && (
          <Link to={`/${catalogSection.id}`} className="btn btn--dark">
            Повернутися до каталогу
          </Link>
        )}
      </p>
    </section>
  )
}
