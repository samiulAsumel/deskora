# CLAUDE.md — deskora

## What this is

A marketplace for renting or selling desks, meeting rooms, and office
floors (portfolio project). React Router v8 SSR + Hono API on **one**
Cloudflare Worker, D1, R2, Durable Objects, Stripe Connect. Pivoted from an
earlier internal-office-booking-tool direction — see `docs/roadmap.md` for
that history and the ADRs for why the architecture changed. `README.md` has
the product pitch.

## Vision — this is an open-ended platform, not a fixed-scope MVP

The user's explicit direction: build this **like a real Upwork/Fiverr**, and
keep growing it — new milestones get added over time as the user asks for
more, not capped at whatever `docs/roadmap.md` lists today. Treat the
roadmap as "current increment," not "the ceiling."

When scoping a new feature and the user hasn't specified exact behavior,
**default to how Upwork/Fiverr would do it** — that's the standing
depth/maturity benchmark for this project, not a lightweight/demo-only
version of the feature. Concretely, that means things like:

- Seller profiles are a real destination (bio, portfolio/listing history,
  aggregate rating, response time, verification badges) — not just a name.
- Reviews/ratings are two-way and tied to completed orders, with an
  aggregate score surfaced everywhere the seller/listing appears.
- Messaging is a real inbox (threaded, per-order and per-listing, read
  receipts), not a contact form.
- Payments are escrow-style (hold → release), with disputes, refunds, and
  a visible platform commission — not a bare "pay now" button.
- Search/discovery is faceted (category, location, price, rating, keyword)
  with real pagination and sorting, not a single unfiltered list.
- Admin/platform-ops tooling (moderation queue, dispute resolution, payout
  oversight, analytics) is expected, not optional polish.
- Notifications, audit logging, and an API for third-party integration are
  part of the core product, not stretch goals.

When a feature request is ambiguous, ask "what would the Upwork/Fiverr
equivalent of this look like" before defaulting to the smallest possible
implementation. Scope trimming is still fine when the user asks for it
explicitly (e.g. the earlier decision to keep disputes manual-admin rather
than automated arbitration — see "Out of scope" below) — the default is
just biased toward completeness, not against it.

## Commands

```bash
npm install
npm run dev          # single dev server, app + /api/v1, :5173
npm run build        # react-router build (client + SSR bundles)
npm run deploy       # build + wrangler deploy
npm run lint
npm run cf-typegen   # regenerate worker-configuration.d.ts after editing wrangler.jsonc
npm run typecheck
npm run test         # Hono API tests in real workerd
npm run db:migrate:local
npm run db:seed:local
```

## Architecture

```
app/             React Router v8 framework-mode app (isomorphic)
  routes.ts      route config
  root.tsx       document shell, global meta/links, ErrorBoundary
  routes/        route modules — loader/action/meta/component per file
  lib/           shared helpers, *.server.ts = server-only (D1, auth, R2)
workers/         Cloudflare-only code, never imported by the client bundle
  app.ts         handleRequest() — routes /api/v1/* to Hono, else to React
                 Router SSR — shared by both deploy entry points below
  api.ts         Hono app, the PUBLIC /api/v1 surface only
do-worker/       standalone Worker owning ListingDO (Pages can't host a DO
                 class directly) — see ADR-0005. Own tsconfig/wrangler.jsonc.
scripts/         build-pages-worker.mjs + pages-worker-entry.mjs — esbuild
                 bundle for the Cloudflare Pages Advanced Mode deploy target
migrations/      raw SQL, numbered, heavily commented (why each index exists)
tests/           vitest, real Workers runtime (workers/api.ts only — see below)
docs/            ADRs + roadmap
```

Two deploy targets, one build: `wrangler.jsonc` (direct Worker deploy,
`npm run deploy`) for `deskora.sasas.workers.dev`, and
`wrangler-pages.jsonc` (Pages Advanced Mode) for the external custom domain
whose DNS isn't on Cloudflare. `ListingDO` lives in `do-worker/` and is
reached from both via a cross-script binding — see ADR-0005 for the full
reasoning and why this doesn't reopen ADR-0004 (both targets still serve
app + `/api/v1` from one origin per request; only the deploy mechanism
differs). `wrangler.test.jsonc` is a test-only config without the
`LISTING_DO` binding, since a cross-script binding can't resolve inside
`vitest-pool-workers`'s Miniflare — see that file's comment.

## Critical conventions (these cause real bugs if missed)

- **exFAT drive — no symlinks.** `.npmrc` sets `bin-links=false`. Every npm
  script calls the JS entrypoint directly:
  `node node_modules/<pkg>/bin/<file>`, never a bare binary name — `npx`
  doesn't work either on this drive.
- **RR8's context system is `createContext()`/`RouterContextProvider`, not a
  plain object.** `context.cloudflare.env` (from Cloudflare's own docs) does
  **not** apply to this version — use `context.get(cloudflareContext)` from
  `app/lib/cloudflare-context.server.ts`. Set once in `workers/app.ts`, read
  in every loader/action. Getting this wrong is a silent `undefined`, not a
  type error, if the import is missed — see ADR-0004.
- **Never fetch our own `/api/v1` from inside a React Router loader.** Page
  data comes from D1 directly via `app/**/*.server.ts` helpers. `/api/v1`
  exists only for third-party callers.
- **`workers/app.ts` can't be exercised by `vitest-pool-workers`** — it
  imports `virtual:react-router/server-build`, a Vite virtual module that
  only resolves under the real Vite/RR build pipeline. Tests import
  `workers/api.ts` (the Hono app) directly instead. SSR correctness is
  verified by curling a real `npm run dev` response — see README "Testing".
- **No cookies-are-cross-origin problem anymore, but don't assume the old
  bearer-token pattern still applies** — app and API share one origin now
  (ADR-0004 supersedes ADR-0003). Use httpOnly `SameSite=Lax` cookies.
- **No bcrypt.** Doesn't run in Workers. PBKDF2-SHA-256 via `crypto.subtle`
  (ADR-0002).
- **D1 has no exclusion/overlap constraint.** Double-booking/double-selling
  defence is three layers: `ListingDO` serialization → D1
  `UNIQUE(listing_id, slot_start)` on `availability_slots` → the
  `idempotency_key` on `orders`. Never remove one assuming another covers
  it — they catch different failure modes (ADR-0001).
- **Worker isolates share no memory.** Rate limiting, login throttling, any
  "counter" lives in D1 or a Durable Object, never a module-level
  `let`/`Map`.
- **No ORM.** Raw SQL against D1, every query `.bind()`ed. No Drizzle/Prisma.
- **No component library.** Hand-rolled components + `lucide-react` icons.
  No shadcn/ui.
- **"Sell" is category-dependent.** A sold desk/furniture item = ownership of
  a physical object changes hands. A "sold" room/floor is loosely-worded
  space access — never build anything implying real-estate title transfer.
- **Notification drivers default to mock.** The mock driver writes to
  `notifications` (admin Outbox UI). Real WhatsApp/Twilio/Resend clients only
  activate when their env vars are set. Same philosophy for Stripe: test
  mode by default, never require live keys for the demo to work.
- **No real production infrastructure until an actual client buys.** Build
  and document everything to production quality (architecture, error
  handling, tests, ADRs) — but stay on free/test tiers: Cloudflare free
  plan, Stripe test mode, no purchased/live-verified domain wired
  end-to-end, no paid third-party credentials. When a real client commits
  to buying, that's the trigger to provision real infra, not before.

## Out of scope

- Real-estate title transfer / legal property sale — explicitly not what
  "sell a room/floor" means here (see above).
- Native mobile app — PWA (M8) covers installable + offline in one codebase.
- Automated dispute resolution — disputes route to a manual admin queue, not
  an automated arbitration system.

## Working conventions

- Conventional Commits, lowercase imperative subject, scoped
  (`feat(app): ...`, `fix(workers): ...`), **no attribution trailers** —
  matches every other repo on this account.
- Commit only when asked; push only when asked — except where the user's
  global CLAUDE.md's end-of-session commit convention applies; confirm scope
  before pushing to shared/public state if in doubt.
- No LICENSE/CONTRIBUTING (matches outreach-copilot, portbill,
  world-kitchen-atlas).
- Comments explain *why*, not what — especially on migrations, the RR8
  context wiring, and payment code, where a past-bug reference beats a
  restated comment.
- New ADRs go in `docs/adr-000N-title.md` for any decision that deviates
  from the user's global CLAUDE.md defaults or from this account's
  established Cloudflare conventions.
- When the installed version of a fast-moving dependency (React Router,
  Vite, Cloudflare tooling) is newer than pretrained knowledge suggests,
  verify against the real installed package (`npm view`, read the actual
  `.d.ts`/generated template) before writing code against it — this bit us
  once already on RR8's context API (see ADR-0004).
