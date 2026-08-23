import { createRequestHandler, RouterContextProvider } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import api from './api';

// ListingDO now lives in its own standalone Worker (do-worker/) — required
// so the app can also deploy to Cloudflare Pages, which cannot host a
// Durable Object class directly (see docs/adr-0005-listing-do-split.md).
// This Worker reaches it via a cross-script binding (wrangler.jsonc's
// durable_objects.bindings[].script_name), same LISTING_DO binding name as
// before — no application code needs to change.

const requestHandler = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE
);

// Shared by both deploy entry points (this file, for `wrangler deploy`, and
// workers/pages-entry.ts, for the Pages Advanced Mode deploy) so the two
// never drift apart on routing/context logic.
export async function handleRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);

  // Public third-party API — everything else is a page, handled by
  // React Router's SSR request handler below.
  if (url.pathname.startsWith('/api/v1')) {
    const rewritten = new Request(
      new URL(url.pathname.replace(/^\/api\/v1/, '') || '/', url),
      request
    );
    return api.fetch(rewritten, env, ctx);
  }

  // React Router v8's context system: a typed token set once here, read
  // via `context.get(cloudflareContext)` in every loader/action.
  const context = new RouterContextProvider();
  context.set(cloudflareContext, { env, ctx });
  return requestHandler(request, context);
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
