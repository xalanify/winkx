import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/winkx/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'WinkX — Car Scanner',
        short_name: 'WinkX',
        description: 'WinkX Beta 0.1.0 — aponta a câmara a um carro e descobre tudo com IA.',
        lang: 'pt-PT',
        theme_color: '#07090a',
        background_color: '#050607',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/winkx/',
        scope: '/winkx/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/winkx/index.html',
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/(huggingface\.co|cdn-lfs\.hf\.co|cdn-lfs-us-1\.hf\.co|jsdelivr\.net|unpkg\.com)\//i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'winkx-ai-assets',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true, port: 5174 },
  preview: { host: true, port: 4173 },
})
