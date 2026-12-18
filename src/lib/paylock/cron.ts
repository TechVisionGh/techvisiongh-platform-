import "server-only";
import { createHmac } from "node:crypto";
import { SITE_URL } from "@/lib/site";

/**
 * The daily job's password. PAYLOCK_CRON_SECRET if set (32+ characters); otherwise worked out from AUTH_SECRET,
 * so there is nothing extra to set up. Shown only in Admin, PayLock, behind two-step sign-in.
 */
export function cronToken() {
  const own = process.env.PAYLOCK_CRON_SECRET ?? "";
  if (own.length >= 32) return own;
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) return null;
  return createHmac("sha256", secret).update("paylock-cron-v1").digest("base64url");
}

/** The exact command for the Hostinger cron job (fits Hostinger's 255-character limit). */
export function cronCommand() {
  const t = cronToken();
  return t ? `curl -fsS -m 290 -X POST -H "Authorization: Bearer ${t}" ${SITE_URL}/api/paylock/cron` : null;
}
