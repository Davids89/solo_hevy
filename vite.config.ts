import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'

// Repo name = GitHub Pages path. Change ONLY this if the repo is renamed.
// (The installed app is tied to this URL: never change it after installing.)
const REPO = 'solo_hevy'
const BASE = `/${REPO}/`

export default defineConfig({
  base: BASE,
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt', // an update never reloads mid-workout
      includeAssets: ['icon-180.png', 'icon-small.svg', 'exercises/*.webp', 'fonts/*'],
      manifest: {
        name: 'Legs Tomorrow',
        short_name: 'Legs Tmrw',
        display: 'standalone',
        scope: BASE,
        start_url: BASE,
        background_color: '#0C2383',
        theme_color: '#0C2383',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
