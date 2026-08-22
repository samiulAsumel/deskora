import { cloudflareContext } from '~/lib/cloudflare-context.server';
import type { Route } from './+types/media';

// Resource route (no component) — GET /media/*, streams an object straight
// out of R2. R2 buckets aren't publicly readable by default; routing every
// read through the Worker keeps cache headers and any future
// access-control (private listings, ownership checks) in one place.
export async function loader({ params, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const key = params['*'];
  if (!key) return new Response('Not found', { status: 404 });
  if (!env.LISTING_IMAGES) return new Response('Photo storage temporarily unavailable', { status: 503 });

  const object = await env.LISTING_IMAGES.get(key);
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  // Listing photos are immutable once uploaded (a new upload gets a new
  // key), so a long, cacheable max-age is safe.
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');

  return new Response(object.body, { headers });
}
