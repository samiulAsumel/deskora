import { hashPassword, verifyPassword } from './password.server';

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarR2Key: string | null;
  isAdmin: boolean;
  passwordVersion: number;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  password_salt: string;
  password_version: number;
  display_name: string;
  avatar_r2_key: string | null;
  is_admin: number;
}

function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarR2Key: row.avatar_r2_key,
    isAdmin: row.is_admin === 1,
    passwordVersion: row.password_version,
  };
}

export async function getUserByEmail(db: D1Database, email: string): Promise<UserRow | null> {
  return db
    .prepare('SELECT * FROM users WHERE email = ?')
    .bind(email.toLowerCase().trim())
    .first<UserRow>();
}

export async function getUserById(db: D1Database, id: string): Promise<User | null> {
  const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
  return row ? toUser(row) : null;
}

export async function createUser(
  db: D1Database,
  pepper: string,
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await getUserByEmail(db, normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_TAKEN');
  }

  const { hash, salt } = await hashPassword(password, pepper);
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO users (id, email, password_hash, password_salt, display_name)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(id, normalizedEmail, hash, salt, displayName.trim())
    .run();

  return { id, email: normalizedEmail, displayName: displayName.trim(), avatarR2Key: null, isAdmin: false, passwordVersion: 0 };
}

export async function verifyCredentials(
  db: D1Database,
  pepper: string,
  email: string,
  password: string
): Promise<User | null> {
  const row = await getUserByEmail(db, email);
  if (!row) return null;

  const ok = await verifyPassword(password, pepper, { hash: row.password_hash, salt: row.password_salt });
  return ok ? toUser(row) : null;
}

export interface SellerProfile {
  bio: string | null;
  stripeConnectAccountId: string | null;
  stripeOnboardingComplete: boolean;
  ratingAvg: number;
  ratingCount: number;
}

export async function getSellerProfile(db: D1Database, userId: string): Promise<SellerProfile | null> {
  const row = await db
    .prepare('SELECT * FROM seller_profiles WHERE user_id = ?')
    .bind(userId)
    .first<{
      bio: string | null;
      stripe_connect_account_id: string | null;
      stripe_onboarding_complete: number;
      rating_avg: number;
      rating_count: number;
    }>();
  if (!row) return null;
  return {
    bio: row.bio,
    stripeConnectAccountId: row.stripe_connect_account_id,
    stripeOnboardingComplete: row.stripe_onboarding_complete === 1,
    ratingAvg: row.rating_avg,
    ratingCount: row.rating_count,
  };
}

// M1 seller onboarding "shell" — just the DB row. Stripe Connect account
// creation is real work that lands in M5; until then
// stripe_connect_account_id stays null and the UI says so.
export async function becomeSeller(db: D1Database, userId: string): Promise<void> {
  await db
    .prepare('INSERT OR IGNORE INTO seller_profiles (user_id) VALUES (?)')
    .bind(userId)
    .run();
}
