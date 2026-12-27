// Каталог, налаштування магазину й оформлення замовлення.
// Дані беруться зі Google Таблиці через Google Apps Script (apps-script/Code.gs):
//   GET  <apiUrl>?action=catalog → { ok, settings, products }
//   GET  <apiUrl>?action=stats → кількість завантажень (окремо, у downloads.ts)
//   POST <apiUrl> (text/plain, JSON) → оформлення замовлення, лист власнику;
//        для безкоштовних товарів у відповіді є посилання на файл (download)
// Якщо apiUrl у content/shop.json порожній, показується демо-каталог.
import { useSyncExternalStore } from 'react'
import config from '../content/shop.json'
import demo from '../content/demo-catalog.json'
import { site } from './site'
import { parseTags, type Tag } from './tags'

export interface Product {
  id: string
  title: string
  category: string
  price: number
  oldPrice?: number
  short: string
  description: string
  platforms: string[]
  version?: string
  images: string[]
  demo?: string
  /** Мітки зі стовпця «Мітка» (через кому чи крапку з комою) */
  tags: Tag[]
  /** Число зі стовпця «Порядок»: такі товари закріплені вгорі */
  order?: number
  /** Номер рядка в таблиці: що нижче рядок (новіший товар), то вище на сайті */
  row: number
}

export interface ShopSettings {
  shopName: string
  tagline: string
  contactEmail: string
  phone: string
  telegram: string
  about: string
  afterOrder: string
  ordersEnabled: boolean
  currency: string
}

export interface Catalog {
  products: Product[]
  settings: ShopSettings
  demo: boolean
}

const apiUrl = (config as { apiUrl?: string }).apiUrl?.trim() ?? ''

/** Адреса GET-запиту до скрипту; null у демо-режимі */
export const apiAction = (action: string) => (apiUrl ? `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}action=${action}` : null)

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(str(v).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(str).filter(Boolean) : str(v).split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)

/**
 * Типовий порядок товарів: спершу закріплені числом у стовпці «Порядок» (менше — вище),
 * далі всі інші від нових до старих — новий товар, доданий у нижній рядок таблиці, стоїть першим.
 */
export function byDefault(a: Product, b: Product): number {
  if (a.order !== undefined || b.order !== undefined) {
    if (a.order === undefined) return 1
    if (b.order === undefined) return -1
    if (a.order !== b.order) return a.order - b.order
  }
  return b.row - a.row
}

// Відповідь сервера не вважаємо надійною: повертаємо лише коректні поля
function normalize(raw: any, isDemo: boolean): Catalog {
  const s = raw?.settings ?? {}
  const settings: ShopSettings = {
    shopName: str(s.shopName) || site.shopName,
    tagline: str(s.tagline) || site.tagline,
    contactEmail: str(s.contactEmail),
    phone: str(s.phone),
    telegram: str(s.telegram),
    about: str(s.about),
    afterOrder: str(s.afterOrder),
    ordersEnabled: s.ordersEnabled !== false,
    currency: str(s.currency) || 'грн',
  }
  const items: any[] = Array.isArray(raw?.products) ? raw.products : []
  const products: Product[] = items
    .map((p: any, i: number): Product | null => {
      const id = str(p?.id)
      const title = str(p?.title)
      const price = num(p?.price)
      if (!id || !title || !(price >= 0)) return null
      const old = num(p?.oldPrice)
      const order = num(p?.order)
      const row = num(p?.row)
      return {
        id,
        title,
        category: str(p?.category) || 'Інше',
        price,
        oldPrice: old > price ? old : undefined,
        short: str(p?.short),
        description: str(p?.description),
        platforms: list(p?.platforms),
        version: str(p?.version) || undefined,
        images: list(p?.images),
        demo: str(p?.demo) || undefined,
        // Нова версія скрипту віддає масив tags, старіша — рядок badge
        tags: parseTags(Array.isArray(p?.tags) ? p.tags : str(p?.badge)),
        // Старий скрипт ставив 1000+рядок, якщо «Порядок» порожній: таке число не вважаємо закріпленням
        order: Number.isFinite(order) && order < 1000 ? order : undefined,
        row: Number.isFinite(row) ? row : i,
      }
    })
    .filter((p: Product | null): p is Product => !!p)
    .sort(byDefault)
  return { products, settings, demo: isDemo }
}

// ───────── Сховище каталогу (спільне для всіх сторінок) ─────────

const CACHE_KEY = 'shop-catalog-v5'
const FRESH_MS = 2 * 60 * 1000

interface State {
  catalog: Catalog | null
  loading: boolean
  error: string | null
}

let state: State = { catalog: null, loading: true, error: null }
const listeners = new Set<() => void>()
const setState = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function readCache(): { t: number; data: Catalog } | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null')
    return c && typeof c.t === 'number' && c.data ? c : null
  } catch {
    return null
  }
}

async function load() {
  const url = apiAction('catalog')
  if (!url) {
    setState({ catalog: normalize(demo, true), loading: false })
    return
  }
  // Показуємо збережений каталог одразу, а свіжий підвантажуємо у фоні
  const cached = readCache()
  if (cached) {
    setState({ catalog: cached.data, loading: false })
    if (Date.now() - cached.t < FRESH_MS) return
  }
  try {
    const r = await fetch(url)
    const json = await r.json()
    if (!json?.ok) throw new Error(json?.error || 'Помилка сервера')
    const catalog = normalize(json, false)
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data: catalog }))
    } catch {
      /* без кешу теж працює */
    }
    setState({ catalog, loading: false, error: null })
  } catch (err) {
    console.warn('Не вдалося завантажити каталог:', err)
    setState({ loading: false, error: state.catalog ? null : 'Не вдалося завантажити каталог. Спробуйте оновити сторінку.' })
  }
}

let started = false
export function useCatalog(): State {
  if (!started) {
    started = true
    void load()
  }
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

// ───────── Оформлення замовлення ─────────

export interface OrderInput {
  email: string
  phone: string
  comment: string
  ids: string[]
  /** Приманка для ботів: людина це поле не бачить і не заповнює */
  website: string
}

export interface OrderResult {
  number: string
  total: number
  /** E-mail власника з таблиці (ключ email_власника) */
  ownerEmail?: string
  /** Текст для покупця з шаблону в таблиці; між частинами вставляється таблиця замовлення */
  message?: string[]
  /** Чи вдалося надіслати покупцю лист */
  buyerMailSent?: boolean
  items: { id: string; title: string; price: number; /** Посилання на файл безкоштовного товару */ download?: string }[]
}

export class OrderError extends Error {
  constructor(
    message: string,
    public code: string,
    public missing: string[] = [],
  ) {
    super(message)
  }
}

export async function submitOrder(input: OrderInput, catalog: Catalog): Promise<OrderResult> {
  if (!apiUrl) {
    // Демо-режим: нічого нікуди не надсилається
    const items = catalog.products.filter((p) => input.ids.includes(p.id)).map((p) => ({ id: p.id, title: p.title, price: p.price }))
    return { number: 'DEMO-001', total: items.reduce((a, i) => a + i.price, 0), items }
  }
  let json: any
  try {
    // text/plain — «простий» запит, який Google Apps Script приймає з браузера без додаткових дозволів
    const r = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'order', ...input }),
    })
    json = await r.json()
  } catch {
    throw new OrderError('Не вдалося зв’язатися із сервером.', 'network')
  }
  if (!json?.ok) throw new OrderError(str(json?.message) || 'Не вдалося оформити замовлення.', str(json?.error) || 'unknown', list(json?.missing))
  const ownerEmail = str(json.ownerEmail)
  return {
    number: str(json.number),
    total: num(json.total) || 0,
    ...(ownerEmail.includes('@') ? { ownerEmail } : {}),
    ...(Array.isArray(json.message) && json.message.length ? { message: json.message.map((t: unknown) => (typeof t === 'string' ? t : '')) } : {}),
    ...(typeof json.buyerMailSent === 'boolean' ? { buyerMailSent: json.buyerMailSent } : {}),
    items: Array.isArray(json.items)
      ? json.items.map((i: any) => {
          const download = str(i.download)
          return { id: str(i.id), title: str(i.title), price: num(i.price) || 0, ...(/^https?:\/\//.test(download) ? { download } : {}) }
        })
      : [],
  }
}

// ───────── Форматування ─────────

const nf = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })

export function formatPrice(price: number, currency: string): string {
  return price === 0 ? 'Безкоштовно' : `${nf.format(price)} ${currency}`
}
