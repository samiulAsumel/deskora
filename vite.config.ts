import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Frontend (Pages) and API (standalone Worker) are two separate deployments
// talking over CORS — matches outreach-copilot, portbill, world-kitchen-atlas
// on this account. Local dev proxies /api to `wrangler dev` (see server.proxy).
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Roomly — Desk & Room Booking',
        short_name: 'Roomly',
        description: 'Real-time desk and meeting room booking for modern offices.',
        theme_color: '#1e3a5f',
        background_color: '#ffffff',
        display: 'standalone',
        // Placeholder icon set — the real wordmark/icon lands in M9 (logo,
        // photography, marketing pages). SVG "any" size keeps the manifest
        // valid without generating raster assets prematurely.
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        // Booking API calls are handled by our own IndexedDB offline queue
        // (src/lib/offlineQueue.ts), not Workbox runtime caching — Workbox
        // caching a booking mutation response would be actively wrong.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: true,
  },
});
