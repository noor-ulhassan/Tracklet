const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Short random id, URL-safe. 14 chars of base62 is ~83 bits. */
export function newId(length = 14): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/** Longer token for links that grant access (invites). */
export function newToken(): string {
  return newId(32);
}
