import data from '../content/site.json'

/** Вид розділу: catalog — каталог товарів, pages — сторінки з content/pages/<id>/ */
export type SectionType = 'pages' | 'catalog'

export interface Section {
  id: string
  type: SectionType
  icon: string
  title: string
  menu: string
  text: string
}

export interface Category {
  name: string
  icon: string
  text: string
}

export interface Step {
  title: string
  text: string
}

export interface HeroButton {
  text: string
  /** id розділу або адреса сторінки: "catalog", "info/yak-kupyty" */
  link: string
}

interface Raw {
  shopName?: string
  tagline?: string
  heroTitle?: string
  heroText?: string
  heroButtons?: HeroButton[]
  categories?: Partial<Category>[]
  steps?: Step[]
  sections?: Partial<Section>[]
}
const raw = data as Raw

// Файл редагують вручну, тож поля, яких бракує, отримують значення за замовчуванням
export const site = {
  shopName: raw.shopName ?? 'Магазин',
  tagline: raw.tagline ?? '',
  heroTitle: raw.heroTitle ?? '',
  heroText: raw.heroText ?? '',
  heroButtons: raw.heroButtons ?? [],
  steps: raw.steps ?? [],
  categories: (raw.categories ?? [])
    .filter((c) => c?.name)
    .map((c) => ({ name: c.name as string, icon: c.icon ?? '📦', text: c.text ?? '' })) as Category[],
  sections: (raw.sections ?? [])
    .filter((s) => s?.id)
    .map((s) => {
      const id = s.id as string
      const title = s.title ?? id
      return {
        id,
        type: s.type === 'catalog' ? 'catalog' : 'pages',
        icon: s.icon ?? '📄',
        title,
        menu: s.menu || title,
        text: s.text ?? '',
      } as Section
    }),
}

export const sectionById = (id: string | undefined) => site.sections.find((s) => s.id === id)
export const categoryIcon = (name: string) => site.categories.find((c) => c.name === name)?.icon ?? '📦'
