import { DurableObject } from 'cloudflare:workers';

/**
 * One ListingDO instance per listing (idFromName(listingId)), not per floor
 * — a marketplace has no shared floor plan, but every listing still needs a
 * single-threaded write path so two buyers can never win the same date-range
 * reservation or the last unit of stock. Same insight as the original
 * FloorDO design, correctly rescoped. See
 * docs/adr-0001-durable-object-per-listing.md.
 *
 * Reservation/stock-decrement logic and the concurrency tests land in M4.
 * This M0' skeleton only proves the binding, migration, and SQLite storage
 * wiring work end-to-end.
 */
export class ListingDO extends DurableObject<Env> {
  async fetch(): Promise<Response> {
    return new Response('ListingDO placeholder — booking/purchase logic lands in M4', {
      status: 501,
    });
  }
}
