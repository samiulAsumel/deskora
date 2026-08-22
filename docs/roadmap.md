# Roadmap

`deskora` (originally scaffolded as "roomly", renamed once "roomly" turned
out to already be taken as a `pages.dev` project name by someone else)
pivoted from an internal desk/room booking tool (`web.txt`,
REQ-20260822-510344) to a public two-sided marketplace — rent or sell a
desk/room/floor, Upwork/Fiverr-style (seller lists → buyer discovers/books →
escrow payment → completion → review). The milestone numbering restarts at
M0′ to mark that pivot; see the ADRs in this directory for the architectural
reasoning.

- [x] **M0′** — Tear down the CSR scaffold; React Router v8 SSR on a single
      Cloudflare Worker, Hono mounted at `/api/v1`, D1 schema for the
      marketplace data model, R2 bucket for listing images, `ListingDO`
      skeleton, updated CI/CLAUDE.md/README/ADRs
- [x] **M1** — Auth (httpOnly cookie sessions), user profiles, seller
      onboarding shell
- [x] **M2** — Listings CRUD + image upload (R2) + admin moderation queue
- [ ] **M3** — Public search/browse + SSR listing detail page (SEO meta, OG
      tags)
- [ ] **M4** — `ListingDO` booking/stock engine + idempotency + concurrency
      tests
- [ ] **M5** — Stripe Connect: seller onboarding, checkout, hold/release
      escrow, refunds — test mode by default
- [ ] **M6** — Orders (buyer + seller views), reviews, messaging
- [ ] **M7** — Notifications (mock default + real drivers), platform-ops
      admin dashboard, CSV export, audit log
- [ ] **M8** — Public `/api/v1` + OpenAPI/Swagger, PWA, i18n + RTL
- [ ] **M9** — Marketing/legal pages, SEO polish (sitemap, robots.txt,
      structured data), demo seed data + nightly reset
- [ ] **M10** — Test hardening, docs, deploy

See the ADRs in this directory for the architectural rationale behind each
milestone's key decisions.
