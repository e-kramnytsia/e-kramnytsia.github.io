// Посилання для поширення в соцмережах.
// Сторінки сайту мають адреси виду …/#/product/id, але Facebook може відкинути все після «#».
// Тому товар поширюється за адресою …/?product=id, а під час відкриття сайт сам
// переходить на сторінку товару (openSharedLink викликається в main.tsx до запуску маршрутів).

const PARAM = 'product'

/** Адреса сайту без параметрів і без частини після «#» */
const siteUrl = () => window.location.href.split(/[?#]/)[0]

/** Адреса для поширення: товару, а без id — усієї крамниці */
export const shareUrl = (productId?: string) =>
  productId ? `${siteUrl()}?${PARAM}=${encodeURIComponent(productId)}` : siteUrl()

/** Якщо сайт відкрили за поширеним посиланням, показує потрібний товар */
export function openSharedLink() {
  const { hash, search } = window.location
  if (hash && hash !== '#' && hash !== '#/') return
  const id = new URLSearchParams(search).get(PARAM)
  if (id) window.history.replaceState(null, '', `${siteUrl()}#/product/${encodeURIComponent(id)}`)
}

const VIBER_MAX = 200 // довший текст Viber обрізає, і посилання може зникнути

export function shareTargets(url: string, text: string) {
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(text)
  const viberText = text.slice(0, Math.max(0, VIBER_MAX - url.length - 1))
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    viber: `viber://forward?text=${encodeURIComponent(`${viberText} ${url}`.trim())}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  }
}
