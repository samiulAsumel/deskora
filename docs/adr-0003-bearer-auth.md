# ADR-0003: HMAC bearer tokens instead of httpOnly cookies

## Status
Accepted

## Context
The frontend deploys to Cloudflare Pages (`roomly.pages.dev`) and the API to a
separate Cloudflare Worker (`roomly-api.<account>.workers.dev`) — two
different registrable domains. An httpOnly `SameSite` refresh cookie set by
the API is a third-party cookie from the frontend's perspective and is
blocked by default in current browsers (Safari ITP, Chrome's phase-out).

## Decision
Stateless bearer tokens signed with HMAC-SHA-256 via `crypto.subtle`, sent in
`Authorization: Bearer <token>` and stored in memory on the client (not
`localStorage`, to limit XSS blast radius) with a `sessions` table row per
refresh token enabling rotation-on-use and a `pwv` (password version) claim
for instant global invalidation on password change. This is the same pattern
already shipped in `outreach-copilot/worker/lib/auth.ts` and
`world-kitchen-atlas/worker/lib/session.ts`.

## Consequences
- Login throttling and refresh-token state must live in D1 (`sessions`,
  `auth_attempt` tables), never in a module-level variable — Worker isolates
  don't share memory across requests.
- The client must re-authenticate (silent refresh) on cold start since the
  access token isn't persisted; acceptable for a 200-user internal tool.
- A future same-domain deployment (custom domain + Worker route on the same
  apex) could move to httpOnly cookies without changing the token format.
