// Shared D1 query helpers, called directly from route loaders/actions (never
// via an internal fetch to our own /api/v1 — that's for third-party callers
// only). Raw SQL, always .bind()ed — no ORM, matching every other Cloudflare
// project on this account.

export async function getActiveListingCount(db: D1Database): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS count FROM listings WHERE status = 'active'")
    .first<{ count: number }>();
  return row?.count ?? 0;
}
