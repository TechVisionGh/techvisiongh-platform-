import "server-only";
import crypto from "node:crypto";

/**
 * TheBridge (api.bridgeagw.com): card payments and Mobile Money prompts (MTN, Telecel, AirtelTigo).
 * Docs: https://docs.bridgeagw.com/docs  — same integration as Netwave Store (src/lib/bridge.js there).
 *
 * Safety rules (kept from Netwave Store):
 *  - Card buyers pay on Bridge's own page; card numbers never touch this site.
 *  - A payment is confirmed only by asking Bridge for the status of our own transaction ID.
 *    A callback just tells us when to ask. Signed callbacks are checked; a bad signature is refused.
 *  - The amount is fixed by us when the payment starts, and each transaction ID is used once.
 */
const BASE = (process.env.BRIDGE_BASE_URL || "https://api.bridgeagw.com").replace(/\/$/, "");

export type BridgeCreds = { serviceId: number; clientKey: string; secret: string };

/** Tech Vision GH's own Bridge account, for MANAGED sites. Set in hPanel only. */
export function bridgeCreds(): BridgeCreds | null {
  const serviceId = parseInt(process.env.BRIDGE_SERVICE_ID || "", 10);
  const clientKey = (process.env.BRIDGE_CLIENT_KEY || "").trim();
  const secret = (process.env.BRIDGE_SECRET_KEY || "").trim();
  return serviceId > 0 && clientKey && secret ? { serviceId, clientKey, secret } : null;
}

type BridgeAnswer = { response_code?: string; response_message?: string; redirect_url?: string; response_data?: Record<string, unknown> };

async function call(c: BridgeCreds | null, path: string, body: Record<string, unknown>): Promise<{ status: number; data: BridgeAnswer }> {
  if (!c) return { status: 0, data: { response_message: "Bridge is not set up" } };
  const r = await fetch(BASE + path, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${c.clientKey}:${c.secret}`).toString("base64"),
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "TechVisionPayLock/1.0",
    },
    body: JSON.stringify({ service_id: c.serviceId, ...body }),
    signal: AbortSignal.timeout(25_000),
  });
  const data = (await r.json().catch(() => ({}))) as BridgeAnswer;
  return { status: r.status, data };
}

const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);

/** Card: returns Bridge's hosted card page. amount in cedis. */
export async function bridgeStartCard(c: BridgeCreds, o: { transactionId: string; amount: number; reference: string; name: string; callbackUrl: string; landingPage: string }) {
  const res = await call(c, "/make_payment", {
    reference: o.reference.slice(0, 100), transaction_id: o.transactionId, trans_type: "CTM",
    amount: Number(o.amount.toFixed(2)), nw: "CRD", nickname: (o.name || "Customer").slice(0, 60),
    payment_option: "CRD", currency_code: "GHS", currency_val: "1",
    callback_url: o.callbackUrl, request_time: stamp(), landing_page: o.landingPage,
  });
  const url = String(res.data.redirect_url || "");
  if (res.data.response_code === "000" && /^https:\/\//i.test(url)) return { ok: true as const, url };
  return { ok: false as const, message: `${res.data.response_code || res.status}: ${res.data.response_message || "no answer"}` };
}

export const MOMO_NETWORKS = { MTN: "MTN", Telecel: "VOD", AirtelTigo: "AIR" } as const;
export type MomoNetwork = keyof typeof MOMO_NETWORKS;

/** MoMo: asks the network to show a payment prompt on the payer's phone. amount in cedis. */
export async function bridgeStartMomo(c: BridgeCreds, o: { transactionId: string; amount: number; number: string; network: MomoNetwork; name: string; reference: string; callbackUrl: string }) {
  const res = await call(c, "/make_payment", {
    reference: o.reference.slice(0, 100), customer_number: normaliseGhNumber(o.number),
    transaction_id: o.transactionId, trans_type: "CTM", amount: Number(o.amount.toFixed(2)), nw: MOMO_NETWORKS[o.network],
    nickname: (o.name || "Customer").slice(0, 60), payment_option: "MOM", currency_code: "GHS", currency_val: "1",
    callback_url: o.callbackUrl, request_time: stamp(),
  });
  const code = String(res.data.response_code || "");
  if (code === "000" || code === "202") return { ok: true as const };
  return { ok: false as const, message: `${code || res.status}: ${res.data.response_message || "no answer"}` };
}

/** Asks Bridge what happened to our transaction. */
export async function bridgeStatus(c: BridgeCreds, transactionId: string): Promise<{ state: "success" | "failed" | "cancelled" | "pending" | "unknown"; amount: number | null }> {
  const res = await call(c, "/get_transaction_status", { transaction_id: transactionId });
  const d = res.data.response_data || {};
  if (res.data.response_code !== "000" || String(d.transaction_id ?? transactionId) !== transactionId) return { state: "unknown", amount: null };
  const st = String(d.status || "");
  const state = st === "000" ? "success" : st === "001" ? "failed" : st === "003" ? "cancelled" : st === "002" ? "pending" : "unknown";
  const amount = d.amount != null && !isNaN(parseFloat(String(d.amount))) ? parseFloat(String(d.amount)) : null;
  return { state, amount };
}

/** Signed callbacks: X-TheBridge-Timestamp and X-TheBridge-Signature (v1=HMAC-SHA256 of "timestamp.rawbody"). */
export function bridgeSignatureState(rawBody: string, timestamp: string | null, header: string | null, nowSec: number, secret: string | undefined) {
  if (!timestamp && !header) return "unsigned" as const;
  if (!secret || !timestamp || !header) return "bad" as const;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) return "bad" as const;
  const want = Buffer.from("v1=" + crypto.createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest("hex"));
  const got = Buffer.from(header);
  return got.length === want.length && crypto.timingSafeEqual(got, want) ? ("good" as const) : ("bad" as const);
}

/** 0244123456, 244123456 or +233244123456 → 0244123456. Returns "" when it is not a Ghana mobile number. */
export function normaliseGhNumber(input: string) {
  let n = input.replace(/\D/g, "");
  if (n.startsWith("233")) n = n.slice(3);
  if (n.length === 9) n = "0" + n;
  return /^0[235]\d{8}$/.test(n) ? n : "";
}

/** Bridge's callback body names our transaction ID; read it defensively. */
export function callbackTransactionId(raw: string) {
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    const d = (j.response_data ?? j.data ?? j) as Record<string, unknown>;
    const id = String(d.transaction_id ?? j.transaction_id ?? "");
    return /^P[LF]-[A-Z0-9-]{6,60}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
