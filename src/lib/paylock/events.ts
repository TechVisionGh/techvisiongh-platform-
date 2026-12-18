import "server-only";
import { createHmac } from "node:crypto";
import { openSecret } from "./secrets";
import { safeRequest } from "./safefetch";

/**
 * Notifications to a company's own system ("webhooks"), signed with its webhook secret:
 *   X-PayLock-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">
 * Events: payment.succeeded, site.state_changed, site.code_missing, site.code_restored.
 * Never throws and never slows the caller (10 second limit, no redirects, public https addresses only).
 */
export type PaylockEvent = "payment.succeeded" | "site.state_changed" | "site.code_missing" | "site.code_restored" | "test";

export function signBody(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}

export async function emit(agency: { webhookUrl: string; webhookSecret: unknown }, type: PaylockEvent, data: Record<string, unknown>) {
  try {
    if (!agency.webhookUrl) return false;
    const secret = openSecret(agency.webhookSecret);
    if (!secret) return false;
    const body = JSON.stringify({ type, created: new Date().toISOString(), data });
    // safeRequest: https only, private addresses refused at connect time, no redirects, 10 seconds.
    const r = await safeRequest(agency.webhookUrl, {
      method: "POST", timeoutMs: 10_000, maxBytes: 16_384, body,
      headers: { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)), "User-Agent": "PayLock-Webhook/1.0", "X-PayLock-Signature": signBody(secret, body) },
    });
    return r.status >= 200 && r.status < 300;
  } catch {
    return false;
  }
}
