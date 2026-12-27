import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProductImage from '../components/ProductImage'
import { cart, useCart } from '../cart'
import { OrderError, formatPrice, submitOrder, useCatalog } from '../shop'
import { refreshDownloads } from '../downloads'
import { site } from '../site'

const CONTACT_KEY = 'shop-contact'
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/

function savedContact() {
  try {
    return JSON.parse(localStorage.getItem(CONTACT_KEY) ?? '{}') as { email?: string; phone?: string }
  } catch {
    return {}
  }
}

export default function CartPage() {
  const ids = useCart()
  const { catalog, loading } = useCatalog()
  const navigate = useNavigate()
  const saved = savedContact()
  const [email, setEmail] = useState(saved.email ?? '')
  const [phone, setPhone] = useState(saved.phone ?? '')
  const [comment, setComment] = useState('')
  const [website, setWebsite] = useState('') // приманка для ботів
  const [agree, setAgree] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<{ text: string; fallback?: boolean } | null>(null)
  const [touched, setTouched] = useState(false)

  const products = catalog?.products ?? []
  const items = ids.flatMap((id) => products.find((p) => p.id === id) ?? [])
  const missing = ids.filter((id) => !products.some((p) => p.id === id))
  const currency = catalog?.settings.currency ?? 'грн'
  const total = items.reduce((a, p) => a + p.price, 0)
  const allFree = items.length > 0 && total === 0
  const catalogSection = site.sections.find((s) => s.type === 'catalog')

  // Товари, яких уже немає в каталозі, мовчки прибираємо з кошика й попереджаємо про це
  const [removed, setRemoved] = useState(0)
  useEffect(() => {
    if (catalog && !catalog.demo && missing.length) {
      setRemoved((n) => n + missing.length)
      cart.keepOnly(new Set(products.map((p) => p.id)))
    }
  }, [catalog, missing.length, products])

  const emailOk = EMAIL_RE.test(email.trim())
  const phoneOk = !phone.trim() || /^[\d\s+()\-]{5,30}$/.test(phone.trim())
  const formOk = emailOk && phoneOk && agree && items.length > 0

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    setError(null)
    if (!formOk || !catalog) return
    setSending(true)
    try {
      const result = await submitOrder(
        { email: email.trim(), phone: phone.trim(), comment: comment.trim(), ids: items.map((p) => p.id), website },
        catalog,
      )
      try {
        localStorage.setItem(CONTACT_KEY, JSON.stringify({ email: email.trim(), phone: phone.trim() }))
        sessionStorage.setItem('shop-last-order', JSON.stringify({ ...result, email: email.trim() }))
      } catch {
        /* без збереження теж працює */
      }
      cart.clear()
      refreshDownloads()
      navigate('/order-done')
    } catch (err) {
      if (err instanceof OrderError && err.code === 'unavailable') {
        cart.keepOnly(new Set(products.filter((p) => !err.missing.includes(p.id)).map((p) => p.id)))
        setError({ text: 'Деяких товарів уже немає в каталозі. Ми прибрали їх із кошика: перевірте список і спробуйте ще раз.' })
      } else if (err instanceof OrderError && err.code === 'network') {
        setError({ text: 'Не вдалося зв’язатися із сервером. Перевірте інтернет і спробуйте ще раз.', fallback: true })
      } else {
        setError({ text: err instanceof Error ? err.message : 'Не вдалося оформити замовлення.', fallback: true })
      }
    } finally {
      setSending(false)
    }
  }

  // Запасний варіант: надіслати замовлення звичайним листом
  const contactEmail = catalog?.settings.contactEmail
  const mailto = contactEmail
    ? `mailto:${contactEmail}?subject=${encodeURIComponent('Замовлення')}&body=${encodeURIComponent(
        `Хочу замовити:\n${items.map((p) => `- ${p.title} (${formatPrice(p.price, currency)})`).join('\n')}\n\nРазом: ${formatPrice(total, currency)}\nМій e-mail: ${email}\nТелефон: ${phone}`,
      )}`
    : ''

  if (loading && !catalog) {
    return <section className="container block"><p className="notice">Завантаження…</p></section>
  }

  return (
    <section className="container block">
      <p className="breadcrumbs">
        <Link to="/">Головна</Link> / Кошик
      </p>
      <h1 className="block__title">🛒 Кошик</h1>

      {removed > 0 && <p className="notice notice--alert">З кошика прибрано товари, яких більше немає в каталозі: {removed}.</p>}

      {items.length === 0 ? (
        <div className="notice">
          Кошик порожній. {catalogSection && <Link to={`/${catalogSection.id}`}>Перейти до каталогу →</Link>}
        </div>
      ) : (
        <div className="checkout">
          <div className="checkout__items">
            <ul className="cartlist">
              {items.map((p) => (
                <li key={p.id} className="cartitem">
                  <Link to={`/product/${encodeURIComponent(p.id)}`} className="cartitem__img">
                    <ProductImage images={p.images} category={p.category} width={200} />
                  </Link>
                  <div className="cartitem__main">
                    <Link to={`/product/${encodeURIComponent(p.id)}`} className="cartitem__title">
                      {p.title}
                    </Link>
                    <span className="cartitem__meta">{[p.category, p.platforms.join(', ')].filter(Boolean).join(' · ')}</span>
                  </div>
                  <span className="cartitem__price">{formatPrice(p.price, currency)}</span>
                  <button type="button" className="cartitem__remove" aria-label={`Прибрати: ${p.title}`} onClick={() => cart.remove(p.id)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <p className="cart-total">
              Разом: <strong>{formatPrice(total, currency)}</strong>
            </p>
            <button type="button" className="linkbtn" onClick={() => cart.clear()}>
              Очистити кошик
            </button>
          </div>

          <form className="checkout__form" onSubmit={onSubmit} noValidate>
            <h2 className="checkout__title">Оформлення замовлення</h2>
            <p className="muted">
              {allFree
                ? 'Матеріали безкоштовні: одразу після оформлення почнеться їх завантаження, а посилання ми також надішлемо на ваш e-mail.'
                : items.some((p) => p.price === 0)
                  ? 'Безкоштовні матеріали почнуть завантажуватися одразу після оформлення. Реквізити для оплати платних ви побачите одразу на сайті, і ми продублюємо їх на ваш e-mail.'
                  : 'Реквізити для оплати ви побачите одразу після оформлення, і ми продублюємо їх на ваш e-mail.'}
            </p>

            <label className="label" htmlFor="email">
              E-mail <span className="req">*</span>
            </label>
            <input id="email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-invalid={touched && !emailOk} />
            {touched && !emailOk && <p className="field-error">Вкажіть правильну адресу електронної пошти.</p>}

            <label className="label" htmlFor="phone">
              Телефон <span className="muted">(необов'язково)</span>
            </label>
            <input id="phone" className="field" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+380…" aria-invalid={touched && !phoneOk} />
            {touched && !phoneOk && <p className="field-error">Телефон може містити цифри, пробіли, +, дужки й дефіс.</p>}

            <label className="label" htmlFor="comment">
              Коментар <span className="muted">(необов'язково)</span>
            </label>
            <textarea id="comment" className="field" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />

            {/* Приманка для ботів: людина це поле не бачить */}
            <div className="hp" aria-hidden>
              <label>
                Не заповнюйте це поле
                <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
            </div>

            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                Погоджуюсь, що продавець використає мої контакти, щоб зв'язатися зі мною щодо замовлення, і приймаю{' '}
                <Link to="/info/umovy-ta-povernennya" target="_blank">умови продажу</Link>.
              </span>
            </label>
            {touched && !agree && <p className="field-error">Потрібна ваша згода.</p>}

            {catalog && !catalog.settings.ordersEnabled && <p className="notice notice--alert">Приймання замовлень тимчасово призупинено.</p>}
            {error && (
              <div className="notice notice--alert" role="alert">
                <p>{error.text}</p>
                {error.fallback && mailto && (
                  <p>
                    Можна надіслати замовлення листом: <a href={mailto}>відкрити поштову програму</a>.
                  </p>
                )}
              </div>
            )}

            <button type="submit" className="btn btn--dark btn--button btn--wide" disabled={sending || !catalog?.settings.ordersEnabled}>
              {sending ? 'Надсилаємо…' : allFree ? 'Отримати безкоштовно' : `Оформити замовлення · ${formatPrice(total, currency)}`}
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
