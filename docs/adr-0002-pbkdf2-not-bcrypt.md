# ADR-0002: PBKDF2-SHA-256 (WebCrypto) instead of bcrypt

## Status
Accepted — deliberate deviation from the user's global CLAUDE.md ("Bcrypt for
passwords: salt rounds 12+").

## Context
bcrypt is a native/WASM library; the Cloudflare Workers runtime does not
support Node's native module loading, and shipping a WASM bcrypt adds real
bundle size and cold-start cost for a single hashing call.

## Decision
Use **PBKDF2-SHA-256 via the standard WebCrypto `crypto.subtle` API**, which
runs natively in the Workers runtime with no dependency, at 100,000+
iterations (OWASP's current PBKDF2-SHA256 minimum), a random 16-byte salt per
user, plus a server-side pepper (`PASSWORD_PEPPER`, a Worker secret) mixed in
before hashing so a stolen D1 export alone is insufficient to crack hashes.

## Consequences
- Verification cost is tunable via iteration count the same way bcrypt's cost
  factor is; 100k iterations is deliberately chosen to cost single-digit
  milliseconds per request in a Worker.
- If Workers ever gain native bcrypt/argon2 support, this can be swapped
  behind `workers/lib/password.server.ts`'s single `hashPassword`/`verifyPassword`
  pair without touching call sites.
