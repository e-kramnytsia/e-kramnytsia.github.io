import { Link, useParams } from 'react-router-dom'
import { sectionById } from '../site'
import { findPage, pagesOf } from '../contentPages'
import NotFoundPage from './NotFoundPage'

// Одна сторінка з файлу content/pages/<розділ>/<сторінка>.md
export default function ContentPageView() {
  const { sectionId, pageId } = useParams()
  const section = sectionById(sectionId)
  const page = findPage(sectionId, pageId)
  if (!section || !page) return <NotFoundPage />

  const siblings = pagesOf(section.id)
  const index = siblings.findIndex((p) => p.id === page.id)
  const prev = index > 0 ? siblings[index - 1] : undefined
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : undefined

  return (
    <article className="container block article">
      <p className="breadcrumbs">
        <Link to="/">Головна</Link> / <Link to={`/${section.id}`}>{section.title}</Link> / {page.title}
      </p>
      <h1 className="block__title">{page.title}</h1>
      {page.description && <p className="article__lead">{page.description}</p>}
      {page.image && <img className="article__cover" src={page.image} alt="" />}
      <div className="prose" dangerouslySetInnerHTML={{ __html: page.html }} />
      <nav className="article__nav">
        {prev ? <Link to={`/${section.id}/${prev.id}`}>← {prev.title}</Link> : <span />}
        <Link to={`/${section.id}`}>Усі матеріали розділу</Link>
        {next ? <Link to={`/${section.id}/${next.id}`}>{next.title} →</Link> : <span />}
      </nav>
    </article>
  )
}
