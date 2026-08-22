import { redirect } from 'react-router';
import { getSessionUser } from './session.server';
import type { User } from './users.server';

// Throws a redirect (not a return value) so a protected loader/action can
// do `const user = await requireUser(db, request);` and use `user`
// unconditionally below — no `if (!user) return redirect(...)` boilerplate
// repeated at every call site.
export async function requireUser(db: D1Database, request: Request): Promise<User> {
  const user = await getSessionUser(db, request);
  if (!user) {
    const next = new URL(request.url).pathname;
    throw redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  return user;
}
