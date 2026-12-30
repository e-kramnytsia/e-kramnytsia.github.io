interface Props {
  page: number
  pages: number
  onPage: (page: number) => void
}

/** Номери для показу: перша, остання й сусідні з поточною; 0 — пропуск «…» */
function pageItems(page: number, pages: number): number[] {
  const out: number[] = []
  let prev = 0
  for (let n = 1; n <= pages; n++) {
    if (n !== 1 && n !== pages && Math.abs(n - page) > 1) continue
    // Пропуск з однієї сторінки показуємо номером, а не «…»
    if (n - prev === 2) out.push(n - 1)
    else if (n - prev > 2) out.push(0)
    out.push(n)
    prev = n
  }
  return out
}

/** Перемикач сторінок. Якщо сторінка одна, не показується */
export default function Pagination({ page, pages, onPage }: Props) {
  if (pages <= 1) return null
  return (
    <nav className="pagination" aria-label="Сторінки каталогу">
      <button type="button" className="pagination__btn" aria-label="Попередня сторінка" disabled={page === 1} onClick={() => onPage(page - 1)}>
        ‹
      </button>
      {pageItems(page, pages).map((n, i) =>
        n === 0 ? (
          <span key={`gap-${i}`} className="pagination__gap" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            className={`pagination__btn ${n === page ? 'pagination__btn--on' : ''}`}
            aria-label={`Сторінка ${n}`}
            aria-current={n === page ? 'page' : undefined}
            onClick={() => onPage(n)}
          >
            {n}
          </button>
        ),
      )}
      <button type="button" className="pagination__btn" aria-label="Наступна сторінка" disabled={page === pages} onClick={() => onPage(page + 1)}>
        ›
      </button>
    </nav>
  )
}
