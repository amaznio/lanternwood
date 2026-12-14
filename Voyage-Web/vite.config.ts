import path from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// A static site: `npm run build` writes dist/, which Voyage-Client serves at "/".
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  css: { postcss: {} }, // Tailwind runs as a Vite plugin; don't look for a postcss.config.js in a folder above this one
  server: { port: 5174, proxy: { '/api': 'http://localhost:3000', '/play': 'http://localhost:3000' } }, // the game's relay at /api/status, from Voyage-Client
  build: { outDir: 'dist', emptyOutDir: true, assetsDir: 'static' }, // not "assets": that name is the game's
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test-setup.ts'] },
})
