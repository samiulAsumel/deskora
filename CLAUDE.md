# CLAUDE.md — roomly

## What this is

Real-time desk & meeting room booking platform (portfolio project, full spec
from `web.txt` / REQ-20260822-510344). Frontend: Vite+React PWA on Cloudflare
Pages. API: Hono Worker + D1 + Durable Objects. See `README.md` for the
product pitch and `docs/roadmap.md` for milestone status.

## Commands

```bash
npm install
npm run dev          # Vite dev server, :5173, proxies /api → :8787
npm run dev:api      # wrangler dev, :8787 (D1 + Durable Objects, local)
npm run build        # frontend build (Pages picks this up on push)
npm run deploy:api   # wrangler deploy
npm run lint
npm run typecheck
npm run test         # runs in real workerd via @cloudflare/vitest-pool-workers
npm run db:migrate:local
npm run db:seed:local
```

## Architecture

```
src/         Vite + React PWA (Pages)
worker/      Hono API + FloorDO (Worker)
  routes/    /api/v1/* handlers, one file per resource
  lib/       auth, password hashing, notifications, db helpers
  middleware/  auth guard, RBAC guard, audit log, rate limit
  durable/FloorDO.ts   one instance per floor — see docs/adr-0001
migrations/  raw SQL, numbered, heavily commented (why each index exists)
tests/       vitest, real Workers runtime
docs/        ADRs + roadmap
```

## Critical conventions (these cause real bugs if missed)

- **exFAT drive — no symlinks.** `.npmrc` sets `bin-links=false`. Every new
  npm script must call the JS entrypoint directly:
  `node node_modules/<pkg>/bin/<pkg>.js ...`, never a bare binary name or
  anything relying on `node_modules/.bin`.
- **No cookies for auth.** Pages and the Worker are different registrable
  domains — httpOnly refresh cookies get blocked as third-party. Bearer
  tokens only (ADR-0003). Never add a cookie-based auth path "for
  convenience."
- **No bcrypt.** Doesn't run in Workers. PBKDF2-SHA-256 via `crypto.subtle`
  (ADR-0002) — `worker/lib/password.ts` is the only place that touches
  password hashing.
- **D1 has no exclusion/overlap constraint.** Double-booking defence is
  three layers: FloorDO serialization → D1 `UNIQUE(resource_id, slot_start)`
  on `booking_slots` → idempotency keys. Never remove one assuming another
  covers it — they catch different failure modes (ADR-0001).
- **Worker isolates share no memory.** Rate limiting, login throttling, and
  any "counter" must live in D1 or a Durable Object, never a module-level
  `let`/`Map`.
- **CORS lives in exactly one place** — `worker/index.ts`. If a new HTTP
  method is added to any route, add it to `allowMethods` there too
  (outreach-copilot shipped a real bug from forgetting this).
- **No ORM.** Raw SQL against D1, every query `.bind()`ed. No Drizzle/Prisma.
- **No component library.** Hand-rolled components + `lucide-react` icons.
  No shadcn/ui.
- **RTL is a `dir` flip, not a re-skin.** Use CSS logical properties
  (`margin-inline`, `padding-block`, etc.), never `margin-left`/`right`
  directly, so the Arabic locale doesn't need parallel styles.
- **Notification drivers default to mock.** `worker/lib/notifications/` — the
  mock driver writes to the `notifications` table (admin Outbox UI). Real
  WhatsApp/Twilio/Resend clients only activate when their env vars are set.
  Never make the demo depend on real credentials existing.

## Out of scope

- Payment gateway — not needed, this is an internal tool (see `web.txt`).
- Deep HR/payroll integrations — explicitly listed as "avoid" in the
  requirement sheet.
- Native mobile app — PWA covers "mobile app" + "offline mode" from the
  requirement sheet in one codebase; no Expo/React Native planned.

## Working conventions

- Conventional Commits, lowercase imperative subject, scoped
  (`feat(worker): ...`, `fix(booking): ...`), **no attribution trailers** —
  matches every other repo on this account.
- Commit only when asked; push only when asked, **except** where the user's
  global CLAUDE.md's end-of-session commit convention applies — confirm scope
  before pushing to a shared/public state if in doubt.
- No LICENSE/CONTRIBUTING (matches outreach-copilot, portbill,
  world-kitchen-atlas).
- Comments explain *why*, not what — especially on migrations, CORS, and
  auth code, where a past-bug reference beats a restated comment.
- New ADRs go in `docs/adr-000N-title.md` for any decision that deviates from
  the user's global CLAUDE.md defaults or from this account's established
  Cloudflare conventions.
