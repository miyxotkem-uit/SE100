import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const uiRoot = fileURLToPath(new URL('.', import.meta.url))

// A separate entry keeps booking/staff screens and domain imports out of this build.
export default defineConfig({
  root: fileURLToPath(new URL('./review-app', import.meta.url)),
  envDir: uiRoot,
  base: './',
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL('./dist-reviews', import.meta.url)),
    emptyOutDir: true,
    manifest: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4174,
    strictPort: true,
  },
})
