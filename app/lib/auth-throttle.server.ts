// Login throttling lives in D1, never a module-level counter — Worker
// isolates share no memory across requests.
const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = 5;

export async function isThrottled(db: D1Database, email: string): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS count FROM auth_attempts
       WHERE email = ? AND succeeded = 0
         AND created_at > datetime('now', ?)`
    )
    .bind(email.toLowerCase().trim(), `-${WINDOW_MINUTES} minutes`)
    .first<{ count: number }>();
  return (row?.count ?? 0) >= MAX_ATTEMPTS;
}

export async function recordAuthAttempt(
  db: D1Database,
  email: string,
  succeeded: boolean
): Promise<void> {
  await db
    .prepare('INSERT INTO auth_attempts (id, email, succeeded) VALUES (?, ?, ?)')
    .bind(crypto.randomUUID(), email.toLowerCase().trim(), succeeded ? 1 : 0)
    .run();
}
