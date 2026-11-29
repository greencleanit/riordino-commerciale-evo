import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Sostituisci 'riordino-commerciale-evo' con il nome esatto del tuo repository GitHub
export default defineConfig({
  plugins: [react()],
  base: '/riordino-commerciale-evo/',
})
