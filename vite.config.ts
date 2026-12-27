import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

// base: ./ дозволяє сайту працювати на GitHub Pages у будь-якому репозиторії
export default defineConfig({
  base: './',
  plugins: [react()],
  // Плашка у футері: версія сайту й час збірки
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
