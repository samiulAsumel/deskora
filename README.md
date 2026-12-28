# Deskora

A marketplace for renting or selling desks, meeting rooms, and office
floors. List a space in minutes; buyers browse, book, and pay through the
platform — Upwork/Fiverr-style escrow, not "contact the seller and arrange
payment yourselves."

## Live

- App + API: https://deskora.sasas.workers.dev — early build, photo uploads
  temporarily disabled pending R2 being enabled on the account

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
  (SSR + client hydration), Tailwind CSS v4, via `@cloudflare/vite-plugin` —
  one shared `handleRequest()` served from **two** deploy targets: a direct
  Cloudflare Worker (`wrangler.jsonc`, `deskora.sasas.workers.dev`) and
  Cloudflare Pages Advanced Mode (`wrangler-pages.jsonc`, for the external
  custom domain whose DNS isn't on Cloudflare) — see
  [`docs/adr-0004-single-worker-ssr.md`](docs/adr-0004-single-worker-ssr.md)
  and
  [`docs/adr-0005-listing-do-split.md`](docs/adr-0005-listing-do-split.md)
  for why (both still serve app + API from one origin per request; only the
  deploy mechanism differs)
- **Public API:** [Hono](https://hono.dev) + `@hono/zod-openapi`, mounted at
  `/api/v1` in the same request handler — generated OpenAPI spec + Swagger
  UI for third-party integration (M8)
- **Database:** Cloudflare D1 (SQLite), raw SQL with prepared statements —
  no ORM
- **Images:** Cloudflare R2
- **Booking/purchase lock:** one Durable Object per **listing**
  (`ListingDO`), owned by its own standalone Worker (`do-worker/`) and
  reached via a cross-script binding since Pages can't host a DO class
  directly — see ADR-0001 and ADR-0005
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
npm run deploy   # build + wrangler deploy — deskora.sasas.workers.dev

# Standalone ListingDO Worker (only needed when do-worker/listing-do.ts changes):
cd do-worker && wrangler deploy

# Cloudflare Pages target (external custom domain — see ADR-0005):
npm run build
node scripts/build-pages-worker.mjs
wrangler pages deploy build/client --config wrangler-pages.jsonc --project-name deskora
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

**M0′–M2 done** — SSR + API + D1 schema; real auth (signup/login/logout,
httpOnly cookie sessions, seller onboarding shell); listings CRUD, R2 photo
upload, admin moderation queue. `ListingDO` exists as a skeleton only —
booking/stock logic and the concurrency tests land in M4. See
[`docs/roadmap.md`](docs/roadmap.md) for the full milestone breakdown.

## Known limitations

Portfolio demo, not a live paid product. Stripe runs in test mode — no real
money moves. Public demo data resets nightly (see `docs/demo-data.md` once
M9 lands). "Selling" a room/floor is loosely-worded space access, never an
actual real-estate title transfer (see the schema's `deal_type` comment in
`migrations/0001_init.sql`). Everything here is built to production quality,
but real production infrastructure (paid Cloudflare plan, live Stripe keys,
a purchased/verified domain wired end-to-end) only gets provisioned once an
actual client commits to buying.

## Author

Designed & developed by [samiulAsumel](https://github.com/samiulAsumel) · Built with Claude Code
