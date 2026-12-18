import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/security";
import { runReminders } from "@/lib/paylock/reminders";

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
  const r = await runReminders();
  return NextResponse.json({ sent: r.sent, failed: r.failed, skipped: r.skipped }, { headers: { "Cache-Control": "no-store" } });
}
