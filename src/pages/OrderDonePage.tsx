import { Fragment, useEffect, useRef } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { formatPrice, useCatalog, type OrderResult } from '../shop'
import { site } from '../site'
import { startDownload, toDownloadLink } from '../download'

const STARTED_KEY = 'shop-downloads-started'

function lastOrder(): (OrderResult & { email: string }) | null {
  try {
    return JSON.parse(sessionStorage.getItem('shop-last-order') ?? 'null')
  } catch {
    return null
  }
}

type Order = OrderResult & { email: string }

/** Таблиця замовлення, яка вставляється на місце {товари} у шаблоні */
function OrderTable({ order, currency }: { order: Order; currency: string }) {
  return (
    <div className="order-table__wrap">
      <table className="order-table">
        <thead>
          <tr>
            <th>№</th>
            <th>Товар</th>
            <th>Ціна</th>
            <th>Файл для видачі</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i, n) => {
            const link = i.download ? toDownloadLink(i.download) : null
            return (
              <tr key={i.id}>
                <td>{n + 1}</td>
                <td>{i.title}</td>
                <td className="order-table__price">{formatPrice(i.price, currency)}</td>
                <td>
                  {link ? (
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      {link.direct ? 'Завантажити' : 'Відкрити'}
                    </a>
                  ) : i.price > 0 ? (
                    'після оплати'
                  ) : (
                    'надішлемо листом'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function OrderDonePage() {
  const order = lastOrder()
  const { catalog } = useCatalog()
  const autoStarted = useRef(false)

  // Безкоштовні матеріали з посиланням на файл
  const downloads = (order?.items ?? []).flatMap((i) => {
    const link = i.download ? toDownloadLink(i.download) : null
    return link ? [{ ...i, link }] : []
  })
  const paid = (order?.items ?? []).filter((i) => i.price > 0)
  const freeWithoutFile = (order?.items ?? []).filter((i) => i.price === 0 && !i.download)

  // Завантаження стартує автоматично один раз на замовлення (не повторюється після оновлення сторінки)
  useEffect(() => {
    if (!order || autoStarted.current) return
    autoStarted.current = true
    let started: string | null = null
    try {
      started = sessionStorage.getItem(STARTED_KEY)
    } catch {
      /* немає доступу до сховища */
    }
    if (started === order.number) return
    const direct = downloads.filter((d) => d.link.direct)
    if (!direct.length) return
    direct.forEach((d, i) => window.setTimeout(() => startDownload(d.link.url), 400 + i * 1200))
    try {
      sessionStorage.setItem(STARTED_KEY, order.number)
    } catch {
      /* не страшно */
    }
  }, [order, downloads])

  if (!order) return <Navigate to="/" replace />
  const currency = catalog?.settings.currency ?? 'грн'
  const catalogSection = site.sections.find((s) => s.type === 'catalog')
  const after = catalog?.settings.afterOrder
  const hasDirect = downloads.some((d) => d.link.direct)
  const needsMail = paid.length > 0 || freeWithoutFile.length > 0
  // Адреса для зв'язку: email_власника з таблиці, а якщо її немає — e-mail для зв'язку з налаштувань
  const ownerEmail = order.ownerEmail || catalog?.settings.contactEmail || ''
  const ownerLink = ownerEmail ? (
    <>
      {' '}на адресу <a href={`mailto:${ownerEmail}`}><strong>{ownerEmail}</strong></a>
    </>
  ) : null

  return (
    <section className="container block article">
      <h1 className="block__title">✅ Дякуємо! Замовлення прийнято</h1>
      <p className="lead">
        Номер замовлення: <strong>{order.number}</strong>
      </p>
      {order.message ? (
        <div className="notice order-message">
          {order.message.map((part, idx) => (
            <Fragment key={idx}>
              {idx > 0 && <OrderTable order={order} currency={currency} />}
              {part.trim() && <p className="order-message__text">{part.replace(/^\n+|\n+$/g, '')}</p>}
            </Fragment>
          ))}
          <p className="muted">
            {order.buyerMailSent === false
              ? 'Лист із цією інформацією надіслати не вдалося: збережіть або сфотографуйте цю сторінку.'
              : <>Цю саму інформацію ми надіслали на <strong>{order.email}</strong>. Перевірте також папку «Спам».</>}
          </p>
        </div>
      ) : (<>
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
      </>)}

      {downloads.length > 0 && (
        <div className="notice downloads">
          <p>
            <strong>⬇️ Ваші безкоштовні матеріали.</strong>{' '}
            {hasDirect
              ? 'Завантаження вже почалося. Якщо файл не з’явився, натисніть кнопку нижче.'
              : 'Натисніть кнопку, щоб відкрити й завантажити матеріал.'}{' '}
            Посилання ми також надіслали на <strong>{order.email}</strong>.
          </p>
          <ul className="downloads__list">
            {downloads.map((d) => (
              <li key={d.id} className="downloads__item">
                <span className="downloads__title">{d.title}</span>
                <a className="btn btn--dark" href={d.link.url} target="_blank" rel="noopener noreferrer">
                  {d.link.direct ? 'Завантажити' : 'Відкрити'}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {((needsMail && !order.message) || after) && (
        <div className="notice">
          {order.message ? null : paid.length > 0 ? (
            <p>
              <strong>Що далі:</strong> ми надішлемо реквізити для оплати{downloads.length > 0 ? ' платних товарів' : ''} на <strong>{order.email}</strong>. Перевірте також папку «Спам».
              Після оплати надішліть у відповідь на цей лист скріншот або квитанцію, і ми відправимо вам товар. Якщо лист вам не надійшов, надішліть нам лист{ownerLink}, в темі вкажіть "Замовлення", в листі вкажіть назву товару та адресу, на яку надіслати товар або реквізити для оплати, якщо товар не безкоштовний.
            </p>
          ) : freeWithoutFile.length > 0 ? (
            <p>
              <strong>Що далі:</strong> ми надішлемо матеріали на <strong>{order.email}</strong>. Перевірте також папку «Спам». Якщо лист вам не надійшов,
              напишіть нам{ownerLink}, в темі вкажіть "Замовлення", а в листі назву матеріалу.
            </p>
          ) : null}
          {after && <p style={{ whiteSpace: 'pre-line' }}>{after}</p>}
        </div>
      )}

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
