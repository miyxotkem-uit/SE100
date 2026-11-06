import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const uiRoot = fileURLToPath(new URL('.', import.meta.url))

// A separate entry keeps booking/staff screens and domain imports out of this build.
export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const mainSiteUrl = loadEnv(mode, uiRoot, 'VITE_MAIN_SITE_URL').VITE_MAIN_SITE_URL?.trim()
    let validMainSite = false
    try { validMainSite = ['http:', 'https:'].includes(new URL(mainSiteUrl).protocol) } catch { /* Report the configuration error below. */ }
    if (!validMainSite) throw new Error('Đặt VITE_MAIN_SITE_URL thành URL http(s) của website chính trước khi build trang đánh giá riêng.')
  }
  return {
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
  }
})
