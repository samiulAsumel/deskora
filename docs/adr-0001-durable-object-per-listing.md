# ADR-0001: One Durable Object per listing for booking/purchase writes

## Status
Accepted (originally written as "per floor" for the internal-tool version of
this project; rescoped to "per listing" when the product pivoted to a public
marketplace — see `docs/roadmap.md` for that history. The underlying
engineering decision is unchanged, just correctly rescoped.)

## Context
The core requirement is eliminating double bookings/double sales on a
listing: two buyers reserving the same date range, or buying the last unit of
stock, at the same instant. A conventional approach — D1 row + application
transaction — relies on the *application* correctly serializing concurrent
writes; SQLite (D1's engine) has no `EXCLUDE` / range-overlap constraint, so a
transaction alone cannot guarantee it.

Unlike the original internal-tool design, a marketplace has no single shared
floor plan — every listing belongs to a different, unrelated seller. The unit
of serialization that matters here is *a listing*, not *a floor*.

## Decision
Every listing gets one Durable Object (`ListingDO`, `idFromName(listingId)`).
All reservation writes (rent: claiming a date range) and purchase writes
(sale: decrementing stock) for that listing are routed through it. A Durable
Object is single-threaded per instance, so concurrent attempts on the same
listing are serialized by the runtime itself — not by application logic that
could have a gap.

This is layer 1 of 3 (see README "Double-booking defence"). Layer 2 is a D1
`UNIQUE(listing_id, slot_start)` constraint on materialised `availability_slots`
rows, layer 3 is the `idempotency_key` on `orders`. All three exist because
each catches a different failure mode: DO serialization catches races, the D1
constraint catches any write that ever bypasses the DO (a bug, a migration, a
future direct-write feature), and the idempotency key catches client
retries/double-submits.

## Consequences
- SQLite-backed DO storage (`new_sqlite_classes`, not the legacy KV-backed
  class) — proven on this Cloudflare account's free plan by
  `world-kitchen-atlas`'s `VisitCounter` DO.
- Every listing is independent — no cross-listing coordination needed, which
  is a better fit for a marketplace than the old per-floor design (a
  marketplace has no natural grouping of listings the way one office's desks
  share a floor).
- The concurrency test (N parallel checkout requests, exactly one wins) runs
  against `ListingDO` for both the rent (date-range) and sale (stock) code
  paths — lands in M4.
