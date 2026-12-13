import { Fragment, type ReactNode } from 'react'

const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)])/g

/** Звичайний текст із посиланнями, що клікаються (небезпечних тегів не виконуємо ніколи). */
function inline(text: string): ReactNode[] {
  return text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer noopener">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

/**
 * Опис товару з таблиці: порожній рядок розділяє абзаци, рядки з «- » чи «• » — список.
 * Усе виводиться як текст, тож HTML у таблиці на сайті не спрацює.
 */
export default function RichText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/)
  return (
    <div className="prose">
      {blocks.map((block, i) => {
        const lines = block.split('\n').filter((l) => l.trim())
        const bullet = (l: string) => /^\s*[-•*]\s+/.test(l)
        const out: ReactNode[] = []
        let items: string[] = []
        const flush = () => {
          if (items.length) {
            out.push(
              <ul key={`u${out.length}`}>
                {items.map((it, k) => (
                  <li key={k}>{inline(it)}</li>
                ))}
              </ul>,
            )
            items = []
          }
        }
        for (const l of lines) {
          if (bullet(l)) items.push(l.replace(/^\s*[-•*]\s+/, ''))
          else {
            flush()
            out.push(<p key={`p${out.length}`}>{inline(l)}</p>)
          }
        }
        flush()
        return <Fragment key={i}>{out}</Fragment>
      })}
    </div>
  )
}
