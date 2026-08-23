// Bundler input for the Cloudflare Pages deployment (Advanced Mode) — see
// scripts/build-pages-worker.mjs, which esbuild-bundles this file into
// build/client/_worker.js. NOT part of the main app's TypeScript project;
// it only exists to import the already-compiled `build/server/index.js`
// (produced by `npm run build`) and wrap it with the explicit static-asset
// fallback Pages requires. This can't be written as .ts source importing
// workers/app.ts directly, because that file (transitively) imports the
// `virtual:react-router/server-build` Vite virtual module, which only
// resolves under the real Vite build — the same reason
// @cloudflare/vitest-pool-workers can't run workers/app.ts directly either
// (see workers/api.ts's test file comment). By the time this runs, Vite has
// already resolved that virtual module into a real file, so plain esbuild
// bundling works fine from here.
import { handleRequest } from '../build/server/index.js';

export default {
  async fetch(request, env, ctx) {
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return assetResponse;
    }
    return handleRequest(request, env, ctx);
  },
};
