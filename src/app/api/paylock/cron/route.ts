import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/security";
import { runReminders } from "@/lib/paylock/reminders";
import { runWatch } from "@/lib/paylock/watcher";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daily reminders. Called by a Hostinger cron job:
 *   curl -fsS -X POST -H "Authorization: Bearer $PAYLOCK_CRON_SECRET" https://techvisiongh.com/api/paylock/cron
 * Refused unless PAYLOCK_CRON_SECRET is set (32+ characters) and matches.
 */
export async function POST(req: Request) {
  const secret = process.env.PAYLOCK_CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (secret.length < 32 || !safeEqual(got, secret)) return new NextResponse(null, { status: 401 });
  const w = await runWatch();
  const r = await runReminders();
  return NextResponse.json({ sent: r.sent, failed: r.failed, skipped: r.skipped, scanned: w.scanned, codeMissing: w.missing.length, codeRestored: w.restored.length, unreachable: w.unreachable }, { headers: { "Cache-Control": "no-store" } });
}
