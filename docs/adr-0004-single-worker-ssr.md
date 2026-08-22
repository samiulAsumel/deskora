# ADR-0004: Single Worker (React Router v8 SSR) instead of Pages + separate API Worker

## Status
Accepted — deliberate deviation from this account's usual two-deployment
convention (outreach-copilot, portbill, carview, world-kitchen-atlas all
split Pages from a separate API Worker). Supersedes
[ADR-0003](adr-0003-bearer-auth.md)'s bearer-token rationale.

## Context
A listing detail page (a specific desk/room/floor) needs to be indexable by
Google and produce a real link-preview card when shared on WhatsApp/Facebook
— both crawlers fetch the page without executing JavaScript. The account's
usual pattern (Vite CSR SPA on Pages, calling a separate API Worker over
CORS) ships an empty `<div id="root">` to any client that doesn't run the
JS bundle, which is exactly what those crawlers see.

## Decision
Use **React Router v8 in framework mode**, deployed as a single Cloudflare
Worker via the official `@cloudflare/vite-plugin` + `@react-router/dev`
integration (`npm create cloudflare@latest -- --framework=react-router` is
the canonical scaffold; this repo's config was hand-built to match it exactly
after verifying the real generated template, since the package versions
involved are newer than any pretrained knowledge of React Router's API —
notably, `context.cloudflare.env` from Cloudflare's own docs does **not**
apply to this version; RR8 uses a typed `createContext()`/
`RouterContextProvider` system instead, wired explicitly in
`workers/app.ts` and read via `context.get(cloudflareContext)`, see
`app/lib/cloudflare-context.server.ts`).

The public `/api/v1` (Hono + zod-openapi, for third-party integration) is
mounted in the *same* Worker (`workers/app.ts` inspects the path and
delegates to `workers/api.ts` before falling through to React Router's
request handler) rather than as a second deployment.

Page data for React Router loaders is fetched **directly from D1** inside
`app/**/*.server.ts` helpers — never by the SSR code fetching its own
`/api/v1` over HTTP. The `/api/v1` mount exists purely for external
consumers.

## Consequences
- **Auth simplifies**: app and API share one origin now, so httpOnly
  `SameSite=Lax` session cookies work — no more bearer-token-in-memory
  workaround (ADR-0003 superseded).
- **No Cloudflare Pages project at all** — deployment is `wrangler deploy`
  only. The account-wide Cloudflare GitHub App's auto-created-Pages-project
  trap (documented in this account's other repos) doesn't apply here; there's
  nothing for it to auto-create against.
- SPA mode and prerendering are not supported by the Cloudflare Vite plugin
  as of this writing — `ssr: true` in `react-router.config.ts` is the only
  supported mode, which is exactly what's needed here anyway.
- `wrangler types` (run via `postinstall` and `npm run cf-typegen`)
  generates `Env` from `wrangler.jsonc`'s bindings — no hand-written
  `Env`/`@cloudflare/workers-types` dependency needed, unlike the earlier
  internal-tool scaffold.
