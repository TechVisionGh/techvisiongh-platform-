import "server-only";
import { SITE_URL } from "@/lib/site";

/** Google sign-in for Academy students. Off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set in the hosting environment. */
export const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const GOOGLE_REDIRECT = () => `${SITE_URL}/api/academy/google/callback`;
const AUTH = () => process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = () => process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token";

export function googleAuthUrl(state: string, nonce: string) {
  const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: GOOGLE_REDIRECT(), response_type: "code", scope: "openid email profile", state, nonce, prompt: "select_account" });
  return `${AUTH()}?${q}`;
}

export type GoogleProfile = { sub: string; email: string; name: string };

/**
 * Exchanges the code for an ID token directly with Google over TLS (so the token's signature need not be checked again,
 * as OpenID Connect allows for the token endpoint), then checks issuer, audience, expiry, nonce and verified email.
 */
export async function googleProfile(code: string, nonce: string): Promise<GoogleProfile | null> {
  let r: Response;
  try {
    r = await fetch(TOKEN(), {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: GOOGLE_REDIRECT(), grant_type: "authorization_code" }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch { return null; }
  if (!r.ok) { console.error("google token", r.status); return null; }
  const j = (await r.json().catch(() => ({}))) as { id_token?: string };
  const part = j.id_token?.split(".")[1];
  if (!part) return null;
  let c: { iss?: string; aud?: string; exp?: number; nonce?: string; sub?: string; email?: string; email_verified?: boolean | string; name?: string };
  try { c = JSON.parse(Buffer.from(part, "base64url").toString("utf8")); } catch { return null; }
  const issuers = process.env.GOOGLE_ISSUER ? [process.env.GOOGLE_ISSUER] : ["https://accounts.google.com", "accounts.google.com"];
  const issOk = !!c.iss && issuers.includes(c.iss);
  if (!issOk || c.aud !== process.env.GOOGLE_CLIENT_ID || !c.exp || c.exp * 1000 < Date.now() || c.nonce !== nonce) return null;
  if (!c.sub || !c.email || !(c.email_verified === true || c.email_verified === "true")) return null;
  return { sub: c.sub, email: c.email.toLowerCase(), name: (c.name || c.email.split("@")[0]).slice(0, 120) };
}
