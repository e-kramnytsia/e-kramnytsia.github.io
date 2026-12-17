import { Link } from 'react-router-dom'
import type { Product } from '../shop'
import { collectTags, type Tag } from '../tags'
import { tagClass, tagStyle, tagUrl } from './TagChips'

interface Props {
  products: Product[]
  /** Обрані мітки (у каталозі); на головній — порожньо */
  selected?: Tag[]
  /** У каталозі клацання вмикає/вимикає мітку замість переходу */
  onToggle?: (t: Tag) => void
  onClear?: () => void
}

/**
 * Ряд міток-фільтрів, як на маркетплейсах: окремо класи (кружечки з номером), окремо предмети й теми.
 * На головній кожна мітка веде в каталог із цим фільтром; у каталозі мітки можна поєднувати.
 */
export default function TagBar({ products, selected = [], onToggle, onClear }: Props) {
  const all = collectTags(products)
  if (!all.length) return null
  const grades = all.filter((x) => x.tag.kind === 'grade')
  const topics = all.filter((x) => x.tag.kind === 'topic')
  const statuses = all.filter((x) => x.tag.kind === 'status')
  const isOn = (t: Tag) => selected.some((s) => s.key === t.key)

  const chip = ({ tag: t, count }: { tag: Tag; count: number }) => {
    const on = isOn(t)
    const cls = `${tagClass(t)} tagbar__chip ${on ? 'is-on' : ''}`
    const inner =
      t.kind === 'grade' ? (
        <>
          <b className="tagbar__num">{t.label.replace(/\s*клас$/, '')}</b>
          <span className="tagbar__unit">клас</span>
        </>
      ) : (
        <>
          {t.label} <span className="tagbar__count">{count}</span>
        </>
      )
    const title = `${t.label}: ${count} шт.`
    return (
      <li key={t.key}>
        {onToggle ? (
          <button type="button" className={cls} style={tagStyle(t)} aria-pressed={on} title={title} onClick={() => onToggle(t)}>
            {inner}
          </button>
        ) : (
          <Link to={tagUrl(t)} className={cls} style={tagStyle(t)} title={title}>
            {inner}
          </Link>
        )}
      </li>
    )
  }

  return (
    <section className={`tagbar ${onToggle ? 'tagbar--filter' : 'container block tagbar--home'}`} aria-label="Фільтр за класом і предметом">
      {!onToggle && <h2 className="block__title tagbar__title">Швидкий вибір</h2>}
      {grades.length > 0 && (
        <div className="tagbar__row">
          <span className="tagbar__label">Клас</span>
          <ul className="tagbar__list">{grades.map(chip)}</ul>
        </div>
      )}
      {topics.length > 0 && (
        <div className="tagbar__row">
          <span className="tagbar__label">Предмет і тема</span>
          <ul className="tagbar__list">{topics.map(chip)}</ul>
        </div>
      )}
      {statuses.length > 0 && (
        <div className="tagbar__row">
          <span className="tagbar__label">Добірки</span>
          <ul className="tagbar__list">{statuses.map(chip)}</ul>
        </div>
      )}
      {onClear && selected.length > 0 && (
        <button type="button" className="tagbar__clear" onClick={onClear}>
          ✕ Скинути мітки ({selected.length})
        </button>
      )}
    </section>
  )
}
