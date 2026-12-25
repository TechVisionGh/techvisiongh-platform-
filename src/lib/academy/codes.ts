import { randomBytes } from "node:crypto";

// Letters and digits that cannot be confused when read aloud or typed (no 0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomChars(n: number) {
  const bytes = randomBytes(n * 2);
  let out = "";
  for (let i = 0; out.length < n; i++) {
    const v = bytes[i % bytes.length];
    if (v < 248) out += ALPHABET[v % ALPHABET.length]; // 248 = 8 * 31, avoids modulo bias
    if (i > n * 8) return randomChars(n);
  }
  return out;
}

/** Certificate number, e.g. TVGH-7KQ4-MX2P-9RTD. About 2^74 possibilities, so it cannot be guessed. */
export const certificateCode = () => `TVGH-${randomChars(4)}-${randomChars(4)}-${randomChars(4)}`;

/** Payment reference for the gateway. */
export const paymentReference = () => `AC-${randomChars(14)}`;

export const CERT_CODE = /^TVGH-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
export const normaliseCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^TVGH/, "").replace(/(.{4})(?=.)/g, "$1-").replace(/^/, "TVGH-");
