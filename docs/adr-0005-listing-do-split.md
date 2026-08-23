# ADR-0005: ListingDO split into a standalone Worker for Pages deploy

## Status

Accepted

## Context

ADR-0004 put the app and `/api/v1` on a single Cloudflare Worker deployed
with `wrangler deploy`, explicitly rejecting the Pages+separate-Worker split
used elsewhere on this account — one origin, no CORS, one deploy.

That still holds for `deskora.sasas.workers.dev`. But the intended
production custom domain's registrar/DNS is **not** on Cloudflare, and won't
be moved there. A Workers Custom Domain requires the zone itself to be
active on Cloudflare (the domain's nameservers point at Cloudflare). A
Cloudflare Pages custom domain doesn't have that requirement for this case —
it can be mapped with a CNAME record left at the external registrar, no
zone transfer needed. So the custom domain forces a Pages deployment
target, at least for that domain.

Cloudflare Pages cannot host a Durable Object class directly — a DO class
must be owned by a `wrangler deploy`-style Worker. So the app can't stay a
single deployable unit if it needs to be reachable from both a Pages
deployment and its own Worker deployment while still owning `ListingDO`.

## Decision

- `ListingDO` moves out of `workers/durable/` into `do-worker/`, a
  standalone Worker (`deskora-listing-do`) whose only job is owning that
  class (SQLite storage, migrations).
- The main app reaches it via a **cross-script binding**
  (`durable_objects.bindings[].script_name: "deskora-listing-do"`) instead
  of owning the class locally — same `LISTING_DO` binding name as before,
  so no application code changes.
- The main app keeps **two** deploy targets sharing one build:
  - `wrangler.jsonc` / `npm run deploy` — direct Worker deploy, used for
    `deskora.sasas.workers.dev` (ADR-0004's original path, unchanged).
  - `wrangler-pages.jsonc` — Pages Advanced Mode, used for the external
    custom domain. `scripts/build-pages-worker.mjs` esbuild-bundles
    `scripts/pages-worker-entry.mjs` (which wraps the already-built
    `build/server/index.js` with the static-asset-then-SSR-fallback shape
    Pages requires) into `build/client/_worker.js`.
  - Both entry points call the same `handleRequest()` exported from
    `workers/app.ts`, so routing/context logic can't drift between them.
- `wrangler.test.jsonc` is a test-only variant without the `LISTING_DO`
  binding — `vitest-pool-workers`'s Miniflare validates every binding at
  startup, and a cross-script binding can't resolve when the other Worker
  isn't running inside the test harness. Current tests don't touch
  `LISTING_DO`. Revisit at M4 when real `ListingDO` concurrency tests land:
  either a `miniflare.workers` auxiliary-worker entry, or moving the class
  back local to this config for the test run specifically.

## Consequences

- Two deploy commands to run/maintain instead of one (`npm run deploy` for
  the Workers target, `npm run build && node
  scripts/build-pages-worker.mjs && wrangler pages deploy build/client
  --config wrangler-pages.jsonc` for Pages) until one target is dropped.
- `ListingDO` deploys independently of the app now — a schema/behavior
  change to it needs its own `wrangler deploy` from `do-worker/`, separate
  from `npm run deploy`.
- ADR-0004's single-origin/no-CORS reasoning is unaffected: both deploy
  targets still serve the app and `/api/v1` from the same origin per
  request, only the deploy mechanism differs.
- This ADR only concerns the custom domain that needs Pages; it does not
  change the philosophy in CLAUDE.md that no *real* production
  infrastructure (paid plan tier, live payment keys, a purchased/verified
  domain wired end-to-end) gets stood up until an actual client commits to
  buying — until then this stays buildable/deployable but pointed at free
  tiers and test-mode credentials.
