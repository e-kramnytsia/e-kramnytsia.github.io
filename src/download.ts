// Завантаження безкоштовних матеріалів одразу після оформлення замовлення.
// Посилання з таблиці (стовпець «Файл») перетворюємо на пряме посилання для завантаження,
// якщо це можливо (файл Google Диска, Google Документ/Таблиця/Презентація або посилання на файл).

export interface DownloadLink {
  /** Куди вести покупця */
  url: string
  /** true — посилання віддає сам файл, тож завантаження можна запустити автоматично */
  direct: boolean
}

const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|txt|zip|rar|7z|exe|msi|dmg|pkg|apk|crx|mp3|mp4|png|jpe?g)$/i

const DOCS_EXPORT: Record<string, string> = {
  document: 'docx',
  spreadsheets: 'xlsx',
  presentation: 'pptx',
}

export function toDownloadLink(raw: string): DownloadLink | null {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null

  if (u.hostname === 'drive.google.com') {
    // Тека Диска: завантажити одним файлом не можна, просто відкриваємо її
    if (u.pathname.includes('/folders/')) return { url: u.href, direct: false }
    const id = u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? u.searchParams.get('id')
    if (id) return { url: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`, direct: true }
    return { url: u.href, direct: false }
  }

  if (u.hostname === 'docs.google.com') {
    const m = u.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/)
    if (m) return { url: `https://docs.google.com/${m[1]}/d/${m[2]}/export?format=${DOCS_EXPORT[m[1]]}`, direct: true }
    return { url: u.href, direct: false }
  }

  if (u.hostname === 'www.dropbox.com' || u.hostname === 'dropbox.com') {
    u.searchParams.set('dl', '1')
    return { url: u.href, direct: true }
  }

  return { url: u.href, direct: FILE_EXT.test(u.pathname) }
}

/**
 * Запускає завантаження у фоні, не покидаючи сторінку (через невидимий iframe).
 * Так можна завантажити кілька файлів поспіль, а сторінка з кнопками лишається на місці.
 */
export function startDownload(url: string) {
  const frame = document.createElement('iframe')
  frame.style.display = 'none'
  frame.src = url
  document.body.appendChild(frame)
  // Прибираємо iframe згодом: завантаження вже передано браузеру
  window.setTimeout(() => frame.remove(), 60_000)
}
