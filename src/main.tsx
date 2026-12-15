import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { currentTheme, loadThemeFonts } from './themes'

import './styles/themes.css'
import './styles/global.css'
import './styles/skins.css'

// Тема (збережена або типова «Вишиванка») і її шрифти застосовуються одразу
const theme = currentTheme()
document.documentElement.dataset.theme = theme
loadThemeFonts(theme)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* HashRouter: адреси виду /#/professions працюють на GitHub Pages без додаткових налаштувань */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
