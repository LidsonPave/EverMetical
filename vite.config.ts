/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A nova versão só é aplicada quando o utilizador aceita (docs/PWA_OFFLINE.md §5).
      registerType: 'prompt',
      manifest: {
        id: '/',
        name: 'EverMetical',
        short_name: 'EverMetical',
        description: 'Cada metical com um propósito.',
        lang: 'pt-MZ',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // Partilhar um SMS para a app (DS5): POST, para o texto nunca aparecer no URL.
        share_target: {
          action: '/partilhar',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { title: 'title', text: 'text' },
        },
        // D46: barra do sistema igual ao fundo da app; ecrã de arranque em verde-petróleo (D43).
        theme_color: '#F8FAFC',
        background_color: '#002329',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell em precache; os dados financeiros ficam no IndexedDB, nunca no service worker.
        globPatterns: ['**/*.{js,css,html,woff2,png,ico,webmanifest}'],
        // Só o alfabeto latino da Inter é necessário para português.
        globIgnores: ['**/inter-cyrillic*', '**/inter-greek*', '**/inter-vietnamese*'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Recebe o SMS partilhado (POST /partilhar) e entrega-o ao ecrã Colar SMS (DS5).
        importScripts: ['share-target.js'],
        // Sem compressão do sw.js: a compressão bloqueava no Termux (D46).
        mode: 'development',
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // No telemóvel (Termux) os testes de ecrãs são lentos, sobretudo se o Android pôr o Termux
    // em segundo plano: 60 s evita falsos erros por tempo. No CI continuam rápidos.
    testTimeout: 60000,
    hookTimeout: 60000,
    alias: {
      // O service worker só existe no build; nos testes usa-se um substituto.
      'virtual:pwa-register/react': new URL('./src/test/pwaRegisterStub.ts', import.meta.url)
        .pathname,
    },
  },
})
