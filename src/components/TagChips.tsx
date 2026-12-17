import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { site } from '../site'
import { tagHue, type Tag } from '../tags'

const catalogId = site.sections.find((s) => s.type === 'catalog')?.id ?? 'catalog'

/** Адреса каталогу, відфільтрованого за міткою */
export const tagUrl = (t: Tag) => `/${catalogId}?tag=${encodeURIComponent(t.label)}`

/** Колір мітки задається відтінком (--tag-h), решту робить CSS: кожен клас і кожен предмет — свого кольору */
export const tagStyle = (t: Tag): CSSProperties | undefined =>
  t.kind === 'status' ? undefined : ({ '--tag-h': t.kind === 'grade' ? (Math.floor(t.grade ?? 0) * 33 + 200) % 360 : tagHue(t.key) } as CSSProperties)

export const tagClass = (t: Tag) => `tag tag--${t.kind}`

/** Мітки на картці й сторінці товару: кожна окремо, клацання відкриває каталог з цією міткою */
export default function TagChips({ tags, withStatus = false }: { tags: Tag[]; withStatus?: boolean }) {
  const shown = withStatus ? tags : tags.filter((t) => t.kind !== 'status')
  if (!shown.length) return null
  return (
    <ul className="taglist" aria-label="Мітки">
      {shown.map((t) => (
        <li key={t.key}>
          <Link to={tagUrl(t)} className={tagClass(t)} style={tagStyle(t)}>
            {t.kind === 'grade' && <span aria-hidden>🎓 </span>}
            {t.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Яскраві наліпки-статуси на фото товару: «Новинка», «Хіт», «-20%» */
export function StatusBadges({ tags, inline = false }: { tags: Tag[]; inline?: boolean }) {
  const status = tags.filter((t) => t.kind === 'status')
  if (!status.length) return null
  return (
    <span className={`badges ${inline ? 'badges--inline' : ''}`}>
      {status.map((t) => (
        <span key={t.key} className={`product__badge product__badge--${badgeTone(t.key)}`}>
          {t.label}
        </span>
      ))}
    </span>
  )
}

function badgeTone(key: string): string {
  if (/%|знижк|акці|розпродаж|sale/.test(key)) return 'sale'
  if (/хіт|хит|топ|бестселер/.test(key)) return 'hit'
  if (/безкошт|free/.test(key)) return 'free'
  return 'new'
}
