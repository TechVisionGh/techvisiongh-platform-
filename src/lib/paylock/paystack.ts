import "server-only";
import crypto from "node:crypto";

/**
 * Paystack (for companies on their own gateway). Their clients pay on Paystack's checkout page,
 * which offers Mobile Money and cards. A payment counts only after we verify it with Paystack.
 * Docs: https://paystack.com/docs/api/transaction
 */
const BASE = (process.env.PAYSTACK_BASE_URL || "https://api.paystack.co").replace(/\/$/, "");

async function call(secretKey: string, method: "GET" | "POST", path: string, body?: unknown) {
  const r = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(25_000),
  });
  return { status: r.status, data: (await r.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: Record<string, unknown> } };
}

/** amount in cedis; Paystack wants pesewas. Returns Paystack's checkout page. */
export async function paystackStart(secretKey: string, o: { reference: string; amount: number; email: string; callbackUrl: string; description: string }) {
  const res = await call(secretKey, "POST", "/transaction/initialize", {
    reference: o.reference, amount: Math.round(o.amount * 100), currency: "GHS", email: o.email,
    callback_url: o.callbackUrl, channels: ["mobile_money", "card"], metadata: { description: o.description },
  });
  const url = String(res.data.data?.authorization_url || "");
  if (res.data.status && /^https:\/\//i.test(url)) return { ok: true as const, url };
  return { ok: false as const, message: `${res.status}: ${res.data.message || "no answer"}` };
}

export async function paystackStatus(secretKey: string, reference: string): Promise<{ state: "success" | "failed" | "cancelled" | "pending" | "unknown"; amount: number | null }> {
  const res = await call(secretKey, "GET", `/transaction/verify/${encodeURIComponent(reference)}`);
  const d = res.data.data;
  if (!res.data.status || !d || String(d.reference) !== reference) return { state: "unknown", amount: null };
  if (String(d.currency || "GHS") !== "GHS") return { state: "unknown", amount: null };
  const st = String(d.status);
  const amount = typeof d.amount === "number" ? d.amount / 100 : null;
  const state = st === "success" ? "success" : st === "failed" ? "failed" : st === "abandoned" ? "cancelled" : st === "ongoing" || st === "pending" || st === "processing" ? "pending" : "unknown";
  return { state, amount };
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body, using the secret key. */
export function paystackSignatureOk(rawBody: string, header: string | null, secretKey: string) {
  if (!header) return false;
  const want = Buffer.from(crypto.createHmac("sha512", secretKey).update(rawBody).digest("hex"));
  const got = Buffer.from(header);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

export function paystackReference(raw: string) {
  try {
    const ref = String((JSON.parse(raw) as { data?: { reference?: unknown } }).data?.reference ?? "");
    return /^PL-[A-Z0-9-]{6,60}$/.test(ref) ? ref : null;
  } catch {
    return null;
  }
}
