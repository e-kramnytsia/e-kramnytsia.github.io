// Сторінки розділів.
// Кожна сторінка — окремий файл content/pages/<id розділу>/<id сторінки>.md
// Сайт підхоплює всі такі файли сам: щоб додати сторінку, достатньо покласти
// новий файл у теку розділу. Малюнки кладуться в ту саму теку.
// Покрокова інструкція: docs/ІНСТРУКЦІЯ.md
import { Marked, Renderer, type Tokens } from 'marked'

export interface ContentPage {
  /** Розділ (назва теки) */
  section: string
  /** Адреса сторінки (назва файлу без .md) */
  id: string
  title: string
  description: string
  order: number
  /** Обкладинка для картки й верху сторінки (уже готова адреса) */
  image?: string
  hidden: boolean
  html: string
}

const texts = import.meta.glob<string>('../content/pages/**/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const images = import.meta.glob<string>(
  '../content/pages/**/*.{png,jpg,jpeg,webp,gif,svg,PNG,JPG,JPEG,WEBP,GIF,SVG}',
  { eager: true, query: '?url', import: 'default' },
)

/** Знаходить малюнок: спершу в теці сторінки, потім у public/ */
function resolveImage(folder: string, src: string): string {
  const clean = src.trim()
  if (/^(https?:|data:|\/\/)/.test(clean)) return clean
  const local = images[`${folder}/${clean.replace(/^\.\//, '')}`]
  if (local) return local
  return `./${clean.replace(/^\.?\//, '')}`
}

/** Розбирає шапку між рядками --- на початку файлу */
function parseFrontMatter(raw: string) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const meta: Record<string, string> = {}
  const match = text.match(/^---\s*\n([\s\S]*?)\n---\s*(\n|$)/)
  if (!match) return { meta, body: text }
  for (const line of match[1].split('\n')) {
    const m = line.match(/^\s*([A-Za-zА-Яа-яІіЇїЄєҐґ_]+)\s*:\s*(.*)$/)
    if (!m) continue
    let value = m[2].trim()
    if (/^(["'«]).*(["'»])$/.test(value)) value = value.slice(1, -1)
    meta[m[1].toLowerCase()] = value
  }
  return { meta, body: text.slice(match[0].length) }
}

const YOUTUBE = /^\s*https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})\S*\s*$/

/** Рядок, де є лише посилання на YouTube, стає вбудованим відео */
function embedVideos(body: string) {
  return body
    .split('\n')
    .map((line) => {
      const m = line.match(YOUTUBE)
      if (!m) return line
      return `\n<div class="video"><iframe src="https://www.youtube.com/embed/${m[1]}" title="Відео" loading="lazy" allowfullscreen allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>\n`
    })
    .join('\n')
}

function render(folder: string, body: string) {
  const md = new Marked({
    gfm: true,
    breaks: true,
    walkTokens(token) {
      if (token.type === 'image') {
        const img = token as Tokens.Image
        img.href = resolveImage(folder, img.href)
      }
    },
    renderer: {
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens)
        const external = /^https?:/.test(href)
        const t = title ? ` title="${title}"` : ''
        const target = external ? ' target="_blank" rel="noopener"' : ''
        return `<a href="${href}"${t}${target}>${text}</a>`
      },
      table(token) {
        // стандартна таблиця, обгорнута в блок, що прокручується на телефоні
        return `<div class="table-wrap">${Renderer.prototype.table.call(this, token)}</div>`
      },
    },
  })
  return md.parse(embedVideos(body), { async: false }) as string
}

function load(): ContentPage[] {
  const list: ContentPage[] = []
  for (const [path, raw] of Object.entries(texts)) {
    const m = path.match(/content\/pages\/([^/]+)\/([^/]+)\.md$/)
    if (!m) continue // файли глибше або поза теками розділів пропускаються
    const [, section, id] = m
    if (id.startsWith('_')) continue // чернетки й шаблони: _шаблон.md
    const folder = `../content/pages/${section}`
    const { meta, body } = parseFrontMatter(raw)
    const heading = body.match(/^#\s+(.+)$/m)
    const title = meta.title || meta['назва'] || heading?.[1].trim() || id
    // Якщо в тексті є заголовок «# …» такий самий, як назва, не повторюємо його
    const cleanBody = heading && heading[1].trim() === title ? body.replace(heading[0], '') : body
    const image = meta.image || meta['малюнок']
    const order = Number(meta.order ?? meta['порядок'])
    list.push({
      section,
      id,
      title,
      description: meta.description || meta['опис'] || '',
      order: Number.isFinite(order) ? order : 1000,
      image: image ? resolveImage(folder, image) : undefined,
      hidden: /^(true|так|yes)$/i.test(meta.hidden || meta['приховати'] || ''),
      html: render(folder, cleanBody),
    })
  }
  return list.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'uk'))
}

export const contentPages = load()

export function pagesOf(section: string) {
  return contentPages.filter((p) => p.section === section && !p.hidden)
}

export function findPage(section: string | undefined, id: string | undefined) {
  return contentPages.find((p) => p.section === section && p.id === id)
}
