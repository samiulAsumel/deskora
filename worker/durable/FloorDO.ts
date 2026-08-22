import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../types';

/**
 * One FloorDO instance per floor (idFromName(floorId)). A Durable Object is
 * single-threaded, so every booking write for a floor is serialized through
 * this class — double-booking becomes structurally impossible rather than
 * something a transaction merely tries to catch. See docs/adr-0001-durable-
 * object-per-floor.md.
 *
 * The actual slot-lock + booking logic (M2) and the live WebSocket broadcast
 * (M3) land in later milestones. This M0 skeleton only proves the binding,
 * migration, and SQLite storage wiring work end-to-end.
 */
export class FloorDO extends DurableObject<Env> {
  async fetch(): Promise<Response> {
    return new Response('FloorDO placeholder — booking + WebSocket logic lands in M2/M3', {
      status: 501,
    });
  }
}
