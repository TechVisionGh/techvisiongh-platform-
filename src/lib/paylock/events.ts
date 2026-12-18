import "server-only";
import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { openSecret } from "./secrets";
import { isPrivateAddress } from "./watch";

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
    const u = new URL(agency.webhookUrl);
    if (u.protocol !== "https:") return false;
    const addrs = await lookup(u.hostname, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) return false;
    const body = JSON.stringify({ type, created: new Date().toISOString(), data });
    const r = await fetch(u, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000),
      headers: { "Content-Type": "application/json", "User-Agent": "PayLock-Webhook/1.0", "X-PayLock-Signature": signBody(secret, body) },
      body,
    });
    return r.ok;
  } catch {
    return false;
  }
}
