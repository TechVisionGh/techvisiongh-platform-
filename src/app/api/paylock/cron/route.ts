import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { safeEqual } from "@/lib/security";
import { cronToken } from "@/lib/paylock/cron";
import { runReminders } from "@/lib/paylock/reminders";
import { runWatch } from "@/lib/paylock/watcher";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * The daily job: checks websites for the PayLock code and sends due reminders.
 * Called by a Hostinger cron job with the command shown in Admin, PayLock. Refused without the right token,
 * and runs at most once every 5 minutes even with it (everything it does is safe to repeat).
 */
export async function POST(req: Request) {
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const want = cronToken();
  if (!want || !safeEqual(got, want)) return new NextResponse(null, { status: 401 });
  const now = new Date();
  const last = await db.setting.findUnique({ where: { key: "paylock:cronLastRun" } });
  const lastAt = Date.parse(String((last?.value as { at?: string } | null)?.at ?? ""));
  if (lastAt && now.getTime() - lastAt < 5 * 60_000) return NextResponse.json({ skipped: "ran less than 5 minutes ago" }, { status: 429 });
  await db.setting.upsert({ where: { key: "paylock:cronLastRun" }, update: { value: { at: now.toISOString() } }, create: { key: "paylock:cronLastRun", value: { at: now.toISOString() } } });
  const w = await runWatch();
  const r = await runReminders();
  const result = { at: now.toISOString(), sent: r.sent, failed: r.failed, skipped: r.skipped, scanned: w.scanned, codeMissing: w.missing.length, codeRestored: w.restored.length, unreachable: w.unreachable };
  await db.setting.update({ where: { key: "paylock:cronLastRun" }, data: { value: result } });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
