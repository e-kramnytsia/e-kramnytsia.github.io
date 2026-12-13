import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <section className="container block">
      <h1 className="block__title">Сторінку не знайдено</h1>
      <p>
        <Link to="/">Повернутися на головну</Link>
      </p>
    </section>
  )
}
