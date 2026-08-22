# Deskora

A marketplace for renting or selling desks, meeting rooms, and office
floors. List a space in minutes; buyers browse, book, and pay through the
platform — Upwork/Fiverr-style escrow, not "contact the seller and arrange
payment yourselves."

## Live

- App + API (single Worker): https://deskora.sasas.workers.dev — early build,
  photo uploads temporarily disabled pending R2 being enabled on the account

## Why this exists

Portfolio project demonstrating full-stack ability — a real, indexable
marketplace (server-rendered listing pages, not an empty SPA shell) with
backend correctness that's provably safe under concurrency, not just
"usually works." See
[`docs/adr-0001-durable-object-per-listing.md`](docs/adr-0001-durable-object-per-listing.md)
for how double-booking/double-selling is made structurally impossible rather
than merely guarded against.

## Stack

- **App:** [React Router v8](https://reactrouter.com) in framework mode
  (SSR + client hydration), Tailwind CSS v4, on a single **Cloudflare
  Worker** via `@cloudflare/vite-plugin` — see
  [`docs/adr-0004-single-worker-ssr.md`](docs/adr-0004-single-worker-ssr.md)
  for why this replaces the Pages+separate-Worker split used elsewhere on
  this account
- **Public API:** [Hono](https://hono.dev) + `@hono/zod-openapi`, mounted at
  `/api/v1` in the same Worker — generated OpenAPI spec + Swagger UI for
  third-party integration (M8)
- **Database:** Cloudflare D1 (SQLite), raw SQL with prepared statements —
  no ORM
- **Images:** Cloudflare R2
- **Booking/purchase lock:** one Durable Object per **listing**
  (`ListingDO`) — see ADR-0001
- **Payments:** Stripe Connect (Express accounts), **test mode by
  default** — hold-then-release escrow, platform commission (M5)
- **Auth:** httpOnly `SameSite=Lax` session cookie (viable now that app + API
  share one origin — see ADR-0004), PBKDF2-SHA-256 password hashing (ADR-0002)
- **Notifications:** WhatsApp Cloud API / Twilio / Resend behind a provider
  interface with a mock driver as the default (admin "Outbox" page), so the
  live demo needs zero credentials

## Getting started (local dev)

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in SESSION_SECRET, PASSWORD_PEPPER (openssl rand -base64 32)

npm run db:migrate:local
npm run dev                      # single dev server — app + /api/v1, :5173
```

## Testing

```bash
npm run lint
npm run typecheck
npm run test        # Hono API tests run in real workerd via
                     # @cloudflare/vitest-pool-workers. SSR itself is
                     # verified by curling a real dev/build response, not
                     # vitest — workers/app.ts imports a Vite virtual module
                     # that only resolves under the real Vite/React Router
                     # build pipeline.
```

The concurrency test that backs the "zero double-booking" claim: N parallel
checkout requests for the same slot/stock against one `ListingDO`, asserting
exactly one succeeds. (Lands in M4 — `tests/booking-concurrency.test.ts`.)

## Deploying

```bash
npm run deploy   # build + wrangler deploy — no Cloudflare Pages project
                  # involved at all (see ADR-0004)
```

## Data model

`users → listings (desk/room/floor, rent/sale) → orders → payments`, plus
`availability_slots`/`stock` (the D1-level double-booking guard,
`UNIQUE(listing_id, slot_start)`), `reviews`, `messages`. Full schema in
`migrations/`.

## Roles

Any user can be a buyer and/or a seller — no fixed employee/admin RBAC (that
was the old internal-tool model). `is_admin` gates platform-ops only (listing
moderation, disputes, payouts).

## Status

**M0′–M1 done** — SSR + API + D1 schema, and real auth (signup/login/logout,
httpOnly cookie sessions, seller onboarding shell), verified end-to-end in a
browser. See [`docs/roadmap.md`](docs/roadmap.md) for the full milestone
breakdown.

## Known limitations

Portfolio demo, not a live paid product. Stripe runs in test mode — no real
money moves. Public demo data resets nightly (see `docs/demo-data.md` once
M9 lands). "Selling" a room/floor is loosely-worded space access, never an
actual real-estate title transfer (see the schema's `deal_type` comment in
`migrations/0001_init.sql`).
