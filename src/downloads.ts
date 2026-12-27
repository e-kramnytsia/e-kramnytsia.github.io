// Кількість завантажень товарів (GET <apiUrl>?action=stats).
// Завантажується окремо від каталогу, тож сторінка на ці числа не чекає:
// товари показуються одразу, а лічильники з'являються, коли прийде відповідь.
import { useSyncExternalStore } from 'react'
import demo from '../content/demo-catalog.json'
import { apiAction, type Product } from './shop'

const CACHE_KEY = 'shop-downloads-v1'
const FRESH_MS = 2 * 60 * 1000
const TIMEOUT_MS = 30 * 1000

export type Counts = Record<string, number>

interface State {
  /** null — чисел немає: ще завантажуються або недоступні */
  counts: Counts | null
  loading: boolean
}

let state: State = { counts: null, loading: true }
const listeners = new Set<() => void>()
const setState = (next: State) => {
  state = next
  listeners.forEach((l) => l())
}

/** Лише коректні невід'ємні числа */
function normalize(raw: unknown): Counts {
  const entries = Object.entries(raw && typeof raw === 'object' ? raw : {})
  return Object.fromEntries(entries.filter(([, n]) => Number.isInteger(n) && n >= 0))
}

function readCache(): { t: number; data: Counts } | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null')
    return c && typeof c.t === 'number' && c.data ? { t: c.t, data: normalize(c.data) } : null
  } catch {
    return null
  }
}

async function fetchCounts() {
  const url = apiAction('stats')
  if (!url) {
    setState({ counts: normalize(demo.downloads), loading: false })
    return
  }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const json = await r.json()
    if (!json?.ok) throw new Error(json?.error || 'Помилка сервера')
    const counts = normalize(json.downloads)
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), data: counts }))
    } catch {
      /* без кешу теж працює */
    }
    setState({ counts, loading: false })
  } catch (err) {
    // Не критично: крамниця працює й без лічильників (наприклад, зі старою версією скрипту)
    console.warn('Не вдалося завантажити кількість завантажень:', err)
    setState({ counts: state.counts, loading: false })
  }
}

let started = false
function start() {
  if (started) return
  started = true
  const cached = readCache()
  if (cached) {
    state = { counts: cached.data, loading: false }
    if (Date.now() - cached.t < FRESH_MS) return
  }
  void fetchCounts()
}

/** Оновити числа у фоні, наприклад після нового замовлення */
export function refreshDownloads() {
  started = true
  void fetchCounts()
}

export function useDownloads(): State {
  start()
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

/** Найпопулярніші товари; без жодного завантаження товар сюди не потрапляє */
export function mostDownloaded(products: Product[], counts: Counts, limit: number): Product[] {
  return products
    .filter((p) => counts[p.id] > 0)
    .sort((a, b) => counts[b.id] - counts[a.id])
    .slice(0, limit)
}

const nf = new Intl.NumberFormat('uk-UA')
const plural = new Intl.PluralRules('uk-UA')

export const formatCount = (n: number) => nf.format(n)

/** «1 завантаження», «5 завантажень» */
export function formatDownloads(n: number): string {
  const form = plural.select(n)
  return `${formatCount(n)} ${form === 'one' || form === 'few' ? 'завантаження' : 'завантажень'}`
}
