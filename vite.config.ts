import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/codex-reverse-guide/',
  plugins: [react()],
})
