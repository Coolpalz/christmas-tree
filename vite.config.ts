import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves this repository under /christmas-tree/.
export default defineConfig({
  plugins: [react()],
  base: '/christmas-tree/',
})
