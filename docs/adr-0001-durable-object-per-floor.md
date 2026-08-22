# ADR-0001: One Durable Object per floor for booking writes

## Status
Accepted

## Context
The core requirement (`web.txt`, REQ-20260822-510344) is eliminating double
bookings on shared desks/rooms. A conventional approach — D1 row + application
transaction — relies on the *application* correctly serializing concurrent
writes; SQLite (D1's engine) has no `EXCLUDE` / range-overlap constraint, so a
transaction alone cannot guarantee it.

## Decision
Every floor gets one Durable Object (`FloorDO`, `idFromName(floorId)`). All
booking writes for that floor's resources are routed through it. A Durable
Object is single-threaded per instance, so concurrent booking attempts for the
same floor are serialized by the runtime itself — not by application logic
that could have a gap.

This is layer 1 of 3 (see README "Double-booking defence"). Layer 2 is a D1
`UNIQUE(resource_id, slot_start)` constraint on materialised 15-minute slot
rows, layer 3 is idempotency keys on the booking endpoint. All three exist
because each catches a different failure mode: DO serialization catches
races, the D1 constraint catches any write that ever bypasses the DO (a bug,
a migration, a future direct-write feature), and idempotency keys catch
client retries/double-submits.

## Consequences
- Real-time state (who's live-viewing a floor) lives in the DO's WebSocket
  Hibernation API, not in D1 — avoids polling.
- SQLite-backed DO storage (`new_sqlite_classes`, not the legacy KV-backed
  class) — proven on this Cloudflare account's free plan by
  `world-kitchen-atlas`'s `VisitCounter` DO.
- A booking that touches resources across two floors needs two DO round
  trips; not a problem for this domain (a booking is always for one
  desk/room, on one floor).
