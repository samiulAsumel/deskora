import { redirect } from 'react-router';
import { requireUser } from './require-user.server';
import type { User } from './users.server';

// Platform-ops gate — user & listing moderation, disputes, payouts.
// Distinct from requireUser: an authenticated non-admin gets a 403 page,
// not a redirect to /login (they ARE logged in, they're just not staff).
export async function requireAdmin(db: D1Database, request: Request): Promise<User> {
  const user = await requireUser(db, request);
  if (!user.isAdmin) {
    throw redirect('/');
  }
  return user;
}
