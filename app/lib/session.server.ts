import { getUserById, type User } from './users.server';

// httpOnly SameSite=Lax session cookie — viable because app and API now
// share one origin (ADR-0004 supersedes the old bearer-token design in
// ADR-0003). The cookie holds a random opaque token; only its SHA-256 hash
// is ever stored in D1, so a DB read alone can't forge a session.
const COOKIE_NAME = 'deskora_session';
const SESSION_DAYS = 30;

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function createSession(
  db: D1Database,
  userId: string,
  passwordVersion: number
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, password_version_at_issue, expires_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(crypto.randomUUID(), userId, tokenHash, passwordVersion, expiresAt.toISOString())
    .run();

  return { token, expiresAt };
}

export async function destroySessionByToken(db: D1Database, token: string): Promise<void> {
  const tokenHash = await sha256Hex(token);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}

export async function getSessionUser(db: D1Database, request: Request): Promise<User | null> {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return null;

  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT user_id, password_version_at_issue, expires_at FROM sessions WHERE token_hash = ?`
    )
    .bind(tokenHash)
    .first<{ user_id: string; password_version_at_issue: number; expires_at: string }>();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;

  const user = await getUserById(db, row.user_id);
  // Bumped password_version (change-password flow) invalidates every
  // existing session at once, without a separate revocation sweep.
  if (!user || user.passwordVersion !== row.password_version_at_issue) return null;

  return user;
}

export function sessionCookieHeader(request: Request, token: string, expiresAt: Date): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`;
}

export function clearSessionCookieHeader(request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function getSessionToken(request: Request): string | null {
  return readCookie(request, COOKIE_NAME);
}
