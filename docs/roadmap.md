# Roadmap

Execution order for the full feature set in `web.txt` (REQ-20260822-510344).
Every item ships — this is a sequencing plan, not a scope cut.

- [x] **M0** — Repo, tooling (`.npmrc` bin-links workaround, ESLint, Vitest on
      `workerd`, Tailwind v4), CI, design tokens, ADRs, CLAUDE.md
- [ ] **M1** — D1 schema + migrations + seed, bearer auth, RBAC, sessions
- [ ] **M2** — `FloorDO`, slot-lock engine, idempotency, booking endpoints,
      concurrency tests
- [ ] **M3** — Floor-plan UI, pan/zoom, live WebSocket, booking flow
- [ ] **M4** — Admin: floor-plan editor, approvals workflow,
      resource/user/branch management
- [ ] **M5** — Notification provider + WhatsApp/Twilio/Resend drivers +
      outbox + DO alarm scheduler
- [ ] **M6** — Reports/analytics dashboard, CSV/XLSX import + export
- [ ] **M7** — Public `/api/v1`, API keys, rate limiting, OpenAPI + Swagger UI
- [ ] **M8** — PWA install, offline queue, background sync, i18n + RTL
      (Arabic)
- [ ] **M9** — Marketing pages, legal pages (Privacy/Terms/cookie consent),
      logo, copy, SEO
- [ ] **M10** — Test hardening to 80%+, docs, deploy, demo-data seeding +
      nightly reset

See the individual ADRs in this directory for architectural rationale behind
each milestone's key decisions.
