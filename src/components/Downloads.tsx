import { formatCount, formatDownloads, useDownloads } from '../downloads'

/** Кількість завантажень товару. Поки число завантажується, під нього лишається місце, щоб картка не стрибала. */
export default function Downloads({ id }: { id: string }) {
  const { counts, loading } = useDownloads()
  if (!counts) return loading ? <p className="downloads-count" aria-hidden /> : null
  const n = counts[id] ?? 0
  const label = formatDownloads(n)
  return (
    <p className="downloads-count" title={label}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3v12m-5-5 5 5 5-5M4 20h16" />
      </svg>
      <span aria-hidden>{formatCount(n)}</span>
      <span className="visually-hidden">{label}</span>
    </p>
  )
}
