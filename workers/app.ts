import { createRequestHandler, RouterContextProvider } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import api from './api';

export { ListingDO } from './durable/ListingDO';

const requestHandler = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE
);

export default {
  async fetch(request, env, ctx) {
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
  },
} satisfies ExportedHandler<Env>;
