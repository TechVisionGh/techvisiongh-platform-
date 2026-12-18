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

/**
 * Writes the daily job's password into a private file in the hosting account's home folder
 * (~/.paylock/cron-header, readable only by the account), so the cron command itself holds no secret:
 *   curl ... -H @/home/<account>/.paylock/cron-header https://.../api/paylock/cron
 * Called when the server starts and when Admin, PayLock is opened. Returns the file path, or null.
 */
export async function writeCronHeaderFile(): Promise<string | null> {
  const t = cronToken();
  if (!t) return null;
  try {
    const { mkdir, writeFile, chmod } = await import("node:fs/promises");
    const os = await import("node:os");
    const path = await import("node:path");
    const dir = path.join(process.env.HOME || os.homedir(), ".paylock");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await chmod(dir, 0o700);
    const file = path.join(dir, "cron-header");
    await writeFile(file, `Authorization: Bearer ${t}\n`, { mode: 0o600 });
    await chmod(file, 0o600);
    return file;
  } catch {
    return null;
  }
}

/** The cron command that reads the password from that file: safe to show and to store in hPanel. */
export function cronFileCommand(file: string) {
  return `curl -fsS -m 290 -X POST -H @${file} ${SITE_URL}/api/paylock/cron`;
}
