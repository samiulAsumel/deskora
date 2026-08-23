import { DurableObject } from 'cloudflare:workers';

/**
 * One ListingDO instance per listing (idFromName(listingId)), not per floor
 * — a marketplace has no shared floor plan, but every listing still needs a
 * single-threaded write path so two buyers can never win the same date-range
 * reservation or the last unit of stock. Same insight as the original
 * FloorDO design, correctly rescoped. See
 * docs/adr-0001-durable-object-per-listing.md.
 *
 * Lives in its own standalone Worker (this directory), not the main app —
 * Cloudflare Pages cannot host a Durable Object class directly, so the main
 * app (which also deploys to Pages, see docs/adr-0005) reaches this one via
 * a cross-script binding (script_name) instead of owning the class itself.
 *
 * Reservation/stock-decrement logic and the concurrency tests land in M4.
 * This skeleton only proves the binding, migration, and SQLite storage
 * wiring work end-to-end.
 */
export class ListingDO extends DurableObject {
  async fetch(): Promise<Response> {
    return new Response('ListingDO placeholder — booking/purchase logic lands in M4', {
      status: 501,
    });
  }
}

// Required for `wrangler deploy` (a Worker script needs a default export),
// but this class is only ever reached via the LISTING_DO binding from the
// main app or the Pages deployment — never a direct HTTP request to this
// Worker's own URL.
export default {
  async fetch() {
    return new Response('Not found', { status: 404 });
  },
};
