# Roomly

Real-time desk and meeting room booking for modern offices. Click a desk or
room on a color-coded floor plan to book it instantly; office admins manage
the floor plan, approvals, and utilization reports from one dashboard.

Built to replace the WhatsApp-message-and-shared-spreadsheet workflow most
small offices actually use today — and its two failure modes: double
bookings, and admins with no real-time visibility into what's actually free.

## Live

- App: _deploying — link lands after first Pages deploy_
- API: _deploying — link lands after first Worker deploy_

## Why this exists

Portfolio project demonstrating full-stack ability — an interactive
real-time frontend plus backend booking logic that is provably correct under
concurrency, not just "usually works." See
[`docs/adr-0001-durable-object-per-floor.md`](docs/adr-0001-durable-object-per-floor.md)
for how double-booking is made structurally impossible rather than merely
guarded against.

## Stack

- **Frontend:** Vite + React 19 + TypeScript, installable PWA (service worker
  + IndexedDB offline queue), Tailwind CSS v4, `react-i18next` (English +
  Arabic/RTL) → Cloudflare Pages
- **API:** [Hono](https://hono.dev) on Cloudflare Workers, `@hono/zod-openapi`
  for the public `/api/v1` + generated OpenAPI/Swagger UI → a standalone
  Worker, talking to Pages over CORS (matches this account's other live
  Cloudflare projects)
- **Database:** Cloudflare D1 (SQLite), raw SQL with prepared statements — no
  ORM
- **Real-time + booking lock:** Cloudflare Durable Objects, one per floor
  (see ADR-0001), WebSocket Hibernation for live floor-plan updates
- **Auth:** HMAC-SHA-256 bearer tokens via WebCrypto, not cookies (see
  ADR-0003); PBKDF2-SHA-256 password hashing (see ADR-0002)
- **Notifications:** WhatsApp Cloud API, Twilio SMS, Resend email — behind a
  provider interface with a mock driver as the default (admin "Outbox" page),
  so the live demo needs zero credentials

## Getting started (local dev)

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in SESSION_SECRET, PASSWORD_PEPPER (openssl rand -base64 32)
cp .env.example .env

npm run dev:api    # Worker on :8787 (D1 + Durable Objects, local)
npm run dev        # Vite on :5173, proxies /api to :8787
```

Migrations and seed data (once M1 lands):

```bash
npm run db:migrate:local
npm run db:seed:local
```

## Testing

```bash
npm run lint
npm run typecheck
npm run test        # runs inside a real Workers runtime (workerd) via
                     # @cloudflare/vitest-pool-workers — required to exercise
                     # a real FloorDO under concurrent load
```

The concurrency test that backs the "zero double-booking" claim: N parallel
requests for the same slot against one `FloorDO`, asserting exactly one
succeeds. (Lands in M2 — `tests/booking-concurrency.test.ts`.)

## Deploying

```bash
npm run build        # Pages picks this up automatically on push to main
npm run deploy:api   # wrangler deploy
```

> First push to a new repo on this account auto-creates a Cloudflare Pages
> project with an empty build config (serves raw unbuilt source). Check
> `gh api repos/samiulAsumel/roomly/commits/main/check-runs` for the
> "Cloudflare Pages" check and patch `build_config` via the Cloudflare REST
> API if the first deploy looks blank.

## Data model

`organizations → branches → floors → resources`, with `bookings` +
`booking_slots` (15-minute materialised slots, `UNIQUE(resource_id,
slot_start)` — the D1-level double-booking guard) enforcing that a floor's
availability query is a cheap index scan. Full schema in `migrations/`.

## Roles

`employee` (books desks/rooms), `office_admin` (manages floor plan, approves
special requests, views reports), `super_admin` (manages branches/settings).
One shared permission matrix (`src/lib/permissions.ts`) drives both API
middleware and frontend route guards.

## Status

**M0 — scaffold.** See [`docs/roadmap.md`](docs/roadmap.md) for the full
milestone breakdown (auth, booking engine, floor-plan UI, admin dashboard,
notifications, reports, public API, PWA/offline, i18n, legal/marketing pages).

## Known limitations

This is a portfolio demo, not a paid product — see the requirement sheet's
own "Avoid" note. No payment gateway (not needed — internal tool). Public
demo data resets nightly; see `docs/demo-data.md` once M1 lands.
