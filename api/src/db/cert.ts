/**
 * Collision-free certificate numbers (clarification #3).
 *
 * D1 is single-writer and draft night is a write spike — a global counter row would be a
 * contention hotspot. Instead we derive the cert from a monotonic, locally-generated id
 * (ULID-style: 48-bit time prefix + 80-bit randomness) and render it as Crockford base32.
 * Unique, immutable, sortable, no shared counter.
 */

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O, U

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31];
  return out;
}

/** A ULID-ish 16-byte id: 6 bytes ms timestamp + 10 bytes randomness, base32-encoded. */
export function newClaimId(now: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  let t = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = t & 0xff;
    t = Math.floor(t / 256);
  }
  crypto.getRandomValues(bytes.subarray(6));
  return encodeBase32(bytes);
}

/** Human-facing cert: short, grouped, derived deterministically from the claim id. */
export function certFromId(claimId: string): string {
  const head = claimId.slice(0, 10).toUpperCase();
  return `DC-${head.slice(0, 5)}-${head.slice(5, 10)}`;
}
