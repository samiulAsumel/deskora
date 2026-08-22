import { reactRouter } from '@react-router/dev/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Single Worker serves both the SSR app (React Router) and the public
// /api/v1 (Hono) — see docs/adr-0004-single-worker-ssr.md for why this
// replaces the Pages+separate-Worker split used elsewhere on this account.
export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: 'ssr' } }), tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
});
