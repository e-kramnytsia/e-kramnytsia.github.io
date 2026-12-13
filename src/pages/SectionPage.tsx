import { Link, useParams } from 'react-router-dom'
import { sectionById } from '../site'
import { pagesOf } from '../contentPages'
import NotFoundPage from './NotFoundPage'
import CatalogPage from './CatalogPage'

// Сторінка розділу. Вид залежить від "type" розділу в content/site.json:
//   catalog — каталог товарів; pages (за замовчуванням) — картки сторінок із content/pages/<id>/
export default function SectionPage() {
  const { sectionId } = useParams()
  const section = sectionById(sectionId)
  if (!section) return <NotFoundPage />
  if (section.type === 'catalog') return <CatalogPage title={section.title} text={section.text} icon={section.icon} />

  const pages = pagesOf(section.id)
  return (
    <section className="container block">
      <p className="breadcrumbs">
        <Link to="/">Головна</Link> / {section.title}
      </p>
      <h1 className="block__title">
        <span aria-hidden>{section.icon}</span> {section.title}
      </h1>
      {section.text && <p className="lead">{section.text}</p>}
      {pages.length === 0 ? (
        <div className="notice">Матеріали цього розділу скоро з'являться.</div>
      ) : (
        <div className="cards cards--pages">
          {pages.map((p) => (
            <Link key={p.id} to={`/${section.id}/${p.id}`} className="card reveal">
              {p.image && <img className="card__cover" src={p.image} alt="" loading="lazy" />}
              <h3 className="card__title">{p.title}</h3>
              {p.description && <p className="card__text">{p.description}</p>}
              <span className="card__more">Читати →</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
