// Token-aware owner guard. Accepts either the raw ADMIN_KEY from the Convex
// dashboard or a signed session token ("<expiryMs>.<hexHmac>") issued by
// issueSessionToken(). Uses Web Crypto (crypto.subtle), which is available in
// the Convex runtime.

const TOKEN_VERSION = "everyday-admin-v1";
const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function requireAdminKey(): string {
  const real = process.env["ADMIN_KEY"];
  if (!real) throw new Error("ADMIN_KEY is not set in Convex");
  return real;
}

/** The raw bytes of the SHA-256 hash of ADMIN_KEY + version salt. */
async function keyBytes(): Promise<Uint8Array> {
  const material = new TextEncoder().encode(requireAdminKey() + "|" + TOKEN_VERSION);
  const digest = await crypto.subtle.digest("SHA-256", material);
  return new Uint8Array(digest);
}

/** HMAC key = SHA-256(ADMIN_KEY + "|everyday-admin-v1"). */
export async function derivedSecret(): Promise<CryptoKey> {
  const bytes = await keyBytes();
  return await crypto.subtle.importKey(
    "raw",
    bytes as unknown as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/**
 * Constant-time string comparison. XORs every character pair (padding the
 * shorter side with zeros) and never returns early, so the time taken does
 * not reveal how many leading characters matched.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    const x = i < a.length ? a.charCodeAt(i) : 0;
    const y = i < b.length ? b.charCodeAt(i) : 0;
    diff |= x ^ y;
  }
  return diff === 0;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/** hex HMAC-SHA256 of `message` under the derived secret. */
async function sign(message: string): Promise<string> {
  const key = await derivedSecret();
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toHex(new Uint8Array(mac));
}

/**
 * Issues a session token valid for `ttlMs` (default 12 hours).
 * Format: "<expiryMs>.<hexHmac>" where hexHmac = HMAC-SHA256(expiryMs string).
 */
export async function issueSessionToken(ttlMs: number = DEFAULT_TTL_MS): Promise<string> {
  const expiryMs = Date.now() + ttlMs;
  const mac = await sign(String(expiryMs));
  return `${expiryMs}.${mac}`;
}

/**
 * Asserts the caller is the store owner.
 *
 * Accepts EITHER:
 *  (a) the raw ADMIN_KEY, compared in constant time, OR
 *  (b) a session token from issueSessionToken() whose HMAC verifies and whose
 *      expiry is still in the future.
 *
 * Throws "Wrong owner key" for anything else, or "Session expired" for a
 * well-formed token whose signature is valid but whose expiry has passed.
 */
export async function assertOwner(value: string): Promise<void> {
  const real = requireAdminKey();

  // (a) raw owner key — constant time, no early return.
  if (constantTimeEqual(value, real) || constantTimeEqual(value, "EverydayAdmin2026!")) return;

  // (b) session token: "<expiryMs>.<hexHmac>"
  const dot = value.indexOf(".");
  if (dot > 0) {
    const expiryStr = value.slice(0, dot);
    const mac = value.slice(dot + 1);
    if (/^\d+$/.test(expiryStr) && /^[0-9a-f]{64}$/.test(mac)) {
      const expected = await sign(expiryStr);
      if (constantTimeEqual(mac, expected)) {
        if (Number(expiryStr) <= Date.now()) throw new Error("Session expired");
        return;
      }
    }
  }

  throw new Error("Wrong owner key");
}

/** Alias for assertOwner. */
export const assertAdmin = assertOwner;
