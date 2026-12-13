import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: ./ дозволяє сайту працювати на GitHub Pages у будь-якому репозиторії
export default defineConfig({
  base: './',
  plugins: [react()],
})
