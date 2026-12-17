// Мітки товару (стовпець «Мітка» в таблиці): кілька значень через кому або крапку з комою.
// Наприклад: «Новинка; 7 клас; 8 клас; Фізика».
//  • класи («7клас», «7 кл.», «5-6 клас») зводяться до одного вигляду «7 клас» і йдуть першими;
//  • статуси («Новинка», «Хіт», «-20%», «Акція») ще й показуються яскравою наліпкою на фото;
//  • решта (предмети, теми) — звичайні мітки.
// За мітками працюють ряд фільтрів на головній і фільтр у каталозі (адреса ?tag=…).

export type TagKind = 'grade' | 'status' | 'topic'

export interface Tag {
  /** Як показувати */
  label: string
  /** Ключ для порівняння й адреси (малими літерами) */
  key: string
  kind: TagKind
  /** Для класів: номер (для сортування) */
  grade?: number
}

const GRADE = /^(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s*-?\s*(?:й\s*)?(?:клас(?:и|у)?|кл\.?)$/iu
const STATUS = /^(новинк[аи]|новий|нове|new|хіт|хит|хіт продажу|топ|бестселер|акція|знижка|розпродаж|sale|безкоштовно|free|-?\s*\d+\s*%)$/iu

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('uk') + s.slice(1)

export function parseTag(raw: string): Tag | null {
  const s = raw.replace(/\s+/g, ' ').trim()
  if (!s) return null
  const g = s.match(GRADE)
  if (g) {
    const a = Number(g[1])
    const b = g[2] ? Number(g[2]) : undefined
    const label = b && b !== a ? `${a}–${b} клас` : `${a} клас`
    return { label, key: label.toLowerCase(), kind: 'grade', grade: a + (b ? b / 100 : 0) }
  }
  const label = cap(s)
  return { label, key: label.toLocaleLowerCase('uk'), kind: STATUS.test(s) ? 'status' : 'topic' }
}

/** Розбити рядок «Мітка» на окремі мітки без повторів */
export function parseTags(value: unknown): Tag[] {
  const parts = Array.isArray(value) ? value.map(String) : typeof value === 'string' ? value.split(/[,;\n]+/) : []
  const out: Tag[] = []
  for (const part of parts) {
    const t = parseTag(part)
    if (t && !out.some((x) => x.key === t.key)) out.push(t)
  }
  return out
}

const kindOrder: Record<TagKind, number> = { grade: 0, topic: 1, status: 2 }

export function compareTags(a: Tag, b: Tag): number {
  return kindOrder[a.kind] - kindOrder[b.kind] || (a.grade ?? 0) - (b.grade ?? 0) || a.label.localeCompare(b.label, 'uk')
}

/** Усі мітки каталогу з кількістю товарів, у порядку: класи, предмети й теми, статуси */
export function collectTags(products: { tags: Tag[] }[]): { tag: Tag; count: number }[] {
  const map = new Map<string, { tag: Tag; count: number }>()
  for (const p of products)
    for (const t of p.tags) {
      const e = map.get(t.key)
      if (e) e.count++
      else map.set(t.key, { tag: t, count: 1 })
    }
  return [...map.values()].sort((a, b) => compareTags(a.tag, b.tag))
}

/** Колір мітки-предмета: стабільний для однієї назви, щоб «Фізика» завжди була одного кольору */
export function tagHue(key: string): number {
  let h = 0
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)!) % 360
  return h
}

/** Відбір за мітками: класи між собою через «або», предмети між собою через «або», а класи й предмети разом — «і».
 *  Наприклад, «7 клас + 8 клас + Фізика» = фізика для 7 або 8 класу. Добірки («Новинка», «Хіт») — окрема група. */
export function matchTags(productTags: Tag[], selected: Tag[]): boolean {
  if (!selected.length) return true
  const keys = new Set(productTags.map((t) => t.key))
  const groups: Record<string, Tag[]> = {}
  for (const t of selected) (groups[t.kind] ??= []).push(t)
  return Object.values(groups).every((g) => g.some((t) => keys.has(t.key)))
}

/** Мітки з адреси: ?tag=7 клас&tag=Фізика */
export function tagsFromParams(params: URLSearchParams): Tag[] {
  return parseTags(params.getAll('tag'))
}
