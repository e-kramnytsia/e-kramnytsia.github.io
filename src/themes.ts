export interface Theme {
  id: string
  name: string
  description: string
  group: 'bold' | 'classic'
  /** Колір кружечка в перемикачі */
  swatch: string
  /** Google Fonts для теми: завантажуються лише тоді, коли тема потрібна */
  fonts?: string
}

export const groupNames: Record<Theme['group'], string> = {
  bold: 'Яскраві стилі',
  classic: 'Класичні',
}

// Порядок тут = порядок у списку тем. Типова тема — «Вишиванка».
export const themes: Theme[] = [
  { id: 'anime', name: 'Аніме', description: 'Пастельні кольори, зірочки, круглі форми', group: 'bold', swatch: 'linear-gradient(135deg, #ff8fc7, #8ec5ff)',
    fonts: 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;800&family=Nunito:wght@400;700&display=swap' },
  { id: 'techno', name: 'Техно', description: 'Неон, сітка й моноширинний шрифт', group: 'bold', swatch: 'linear-gradient(135deg, #070b12 50%, #00e5ff 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Unbounded:wght@600;800&family=JetBrains+Mono:wght@400;700&display=swap' },
  { id: 'comic', name: 'Комікс', description: 'Товсті контури, яскраві плями, крапки', group: 'bold', swatch: 'linear-gradient(135deg, #ffd60a 50%, #e63946 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Rubik+Mono+One&family=Rubik:wght@400;700&display=swap' },
  { id: 'pixel', name: 'Піксель', description: 'Ретро-гра у стилі 8 біт', group: 'bold', swatch: 'linear-gradient(135deg, #2b1f5c 50%, #ffcc00 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Pixelify+Sans:wght@400;700&display=swap' },
  { id: 'space', name: 'Космос', description: 'Зоряне небо й фіолетове сяйво', group: 'bold', swatch: 'radial-gradient(circle at 30% 30%, #a78bfa, #070420 70%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Exo+2:wght@400;700;800&display=swap' },
  { id: 'notebook', name: 'Зошит', description: 'Рукописний шрифт на аркуші в лінійку', group: 'bold', swatch: 'repeating-linear-gradient(#fffef6 0 6px, #9ec5ff 6px 7px)',
    fonts: 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Comfortaa:wght@400;700&display=swap' },
  { id: 'vyshyvanka', name: 'Вишиванка', description: 'Біла, синя й жовта, з орнаментною стрічкою', group: 'bold', swatch: 'linear-gradient(135deg, #1e40af 50%, #f5c518 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800;900&family=Nunito:wght@400;600;700&display=swap' },
  { id: 'veselka', name: 'Веселка', description: 'Райдужні градієнти й кольорові картки', group: 'bold', swatch: 'linear-gradient(135deg, #ff5f6d, #ffc371, #47e891, #3fa9f5, #a259ff)',
    fonts: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@800;900&family=Nunito:wght@400;600;700&display=swap' },
  { id: 'limonad', name: 'Лимонад', description: 'Соковиті жовтий, лайм і рожевий', group: 'bold', swatch: 'linear-gradient(135deg, #d4ff3f 50%, #ff2e7e 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Rubik:wght@500;800&family=Manrope:wght@400;600;700&display=swap' },
  { id: 'neonpop', name: 'Неон-поп', description: 'Темний фон і неонові рожевий та лайм', group: 'bold', swatch: 'linear-gradient(135deg, #120a24 50%, #ff3ea5 50%)',
    fonts: 'https://fonts.googleapis.com/css2?family=Russo+One&family=Manrope:wght@400;600;700&display=swap' },
  { id: 'kanikuly', name: 'Канікули', description: 'Захід сонця над морем', group: 'bold', swatch: 'linear-gradient(180deg, #ff9a3c, #ff6b6b, #2ec4b6)',
    fonts: 'https://fonts.googleapis.com/css2?family=Jost:wght@500;800&family=Nunito:wght@400;600;700&display=swap' },
  { id: 'paper', name: 'Папір', description: 'Чорно-біла, за логотипом ліцею', group: 'classic', swatch: '#161616' },
  { id: 'lake', name: 'Озеро', description: 'Спокійна синя', group: 'classic', swatch: '#1f4e79' },
  { id: 'reed', name: 'Очерет', description: 'Спокійна зелена', group: 'classic', swatch: '#2f5d3a' },
  { id: 'dawn', name: 'Світанок', description: 'Тепла теракотова', group: 'classic', swatch: '#b4532a' },
  { id: 'night', name: 'Ніч', description: 'Темна', group: 'classic', swatch: 'linear-gradient(135deg, #121212 50%, #ece8df 50%)' },
  { id: 'contrast', name: 'Контраст', description: 'Для людей зі слабким зором', group: 'classic', swatch: 'linear-gradient(135deg, #000000 50%, #ffd400 50%)' },
]

export const DEFAULT_THEME = 'vyshyvanka'
export const THEME_STORAGE_KEY = 'shop-theme' // той самий ключ читає index.html

/** Підключити шрифти теми (один раз) */
export function loadThemeFonts(id: string) {
  const theme = themes.find((t) => t.id === id)
  if (!theme?.fonts || document.querySelector(`link[data-theme-fonts="${id}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = theme.fonts
  link.dataset.themeFonts = id
  document.head.appendChild(link)
}

export function currentTheme(): string {
  const id = document.documentElement.dataset.theme
  return themes.some((t) => t.id === id) ? id! : DEFAULT_THEME
}

export function applyTheme(id: string) {
  loadThemeFonts(id)
  document.documentElement.dataset.theme = id
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id)
  } catch {
    /* приватний режим браузера: просто не запам'ятовуємо */
  }
}
