// Картинки товарів: звичайні посилання або файли з Google Диска.

/** Ідентифікатор файлу Google Диска з посилання виду …open?id=… або …/file/d/…/ */
export function driveId(url: string): string | null {
  return (
    url.match(/drive\.google\.com\/.*[?&]id=([\w-]+)/)?.[1] ??
    url.match(/drive\.google\.com\/file\/d\/([\w-]+)/)?.[1] ??
    null
  )
}

/** Адреса картинки для показу (для файлів Google Диска — мініатюра потрібної ширини). */
export function imgSrc(url: string, width = 800): string {
  const id = driveId(url)
  if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w${width}`
  // Відносні адреси (файл у теці public/) працюють від кореня сайту
  return /^(https?:|data:|\/\/|\.)/.test(url) ? url : `./${url.replace(/^\//, '')}`
}

/** Тільки http(s)-посилання: усе інше (javascript: тощо) із таблиці на сайт не потрапляє. */
export const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined)
