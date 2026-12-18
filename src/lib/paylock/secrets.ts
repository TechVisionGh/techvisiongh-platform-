import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { sha256 } from "@/lib/security";

/** Gateway keys of a company, sealed with AES-256-GCM (same scheme as the mail password). Never sent back out. */
export type GatewayKeys =
  | { provider: "bridge"; serviceId: number; clientKey: string; secret: string }
  | { provider: "paystack"; secretKey: string };

type Sealed = { iv: string; tag: string; data: string };

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return createHash("sha256").update(`paylock-gateway:${secret}`).digest();
}

export function sealKeys(keys: GatewayKeys): Sealed {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(keys), "utf8"), c.final()]);
  return { iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
}

export function openKeys(v: unknown): GatewayKeys | null {
  const s = v as Partial<Sealed> | null;
  if (!s?.iv || !s.tag || !s.data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(s.iv, "base64"));
    d.setAuthTag(Buffer.from(s.tag, "base64"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(s.data, "base64")), d.final()]).toString("utf8")) as GatewayKeys;
  } catch {
    return null;
  }
}

/** One sealed secret string (a company's webhook signing secret; we must be able to sign with it, so it is sealed, not hashed). */
export function sealSecret(secret: string) {
  return sealKeys({ provider: "paystack", secretKey: secret }); // same AES-256-GCM envelope
}
export function openSecret(v: unknown): string | null {
  const k = openKeys(v);
  return k && k.provider === "paystack" ? k.secretKey : null;
}
export function newWebhookSecret() {
  return `whsec_${randomBytes(24).toString("base64url")}`;
}

/** Company API keys: shown once, stored only as a SHA-256 hash. */
export function newApiKey() {
  const key = `plk_live_${randomBytes(24).toString("base64url")}`;
  return { key, hash: sha256(key), hint: key.slice(-6) };
}
export const apiKeyHash = (key: string) => sha256(key);
