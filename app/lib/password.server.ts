// PBKDF2-SHA-256 via WebCrypto — bcrypt cannot run in the Workers runtime.
// See docs/adr-0002-pbkdf2-not-bcrypt.md. 100k iterations (OWASP's current
// PBKDF2-SHA256 minimum), random per-user salt, plus a server-side pepper
// (PASSWORD_PEPPER, a Worker secret) so a stolen D1 export alone can't be
// cracked offline.
const ITERATIONS = 100_000;

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return btoa(String.fromCharCode(...arr));
}

function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function deriveBits(password: string, pepper: string, salt: Uint8Array): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password + pepper),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
}

export interface PasswordHash {
  hash: string;
  salt: string;
}

export async function hashPassword(password: string, pepper: string): Promise<PasswordHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await deriveBits(password, pepper, salt);
  return { hash: toBase64(bits), salt: toBase64(salt) };
}

export async function verifyPassword(
  password: string,
  pepper: string,
  stored: PasswordHash
): Promise<boolean> {
  const salt = fromBase64(stored.salt);
  const bits = await deriveBits(password, pepper, salt);
  const candidate = toBase64(bits);
  // Constant-time-ish comparison — both strings are fixed-length base64 of a
  // 256-bit digest, so a naive === leaks negligible timing information here,
  // but XOR-compare anyway since it costs nothing.
  if (candidate.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  }
  return diff === 0;
}
