import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { GAME_NAME } from './src/config.ts'

export default defineConfig({
  // GitHub Pages serves the game from /Poly-Zoo/.
  base: process.env.BASE_PATH ?? '/Poly-Zoo/',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: GAME_NAME, short_name: GAME_NAME, description: 'Build happy homes for your animals in a pocket-sized low-poly zoo.',
        display: 'standalone', orientation: 'portrait', background_color: '#2f4636', theme_color: '#2f4636', categories: ['games'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'], globIgnores: ['**/*hebrew*', '**/*latin-ext*'] },
    }),
  ],
  test: { include: ['tests/*.test.ts'] },
})
