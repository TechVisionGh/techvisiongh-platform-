import { NextResponse } from "next/server";
import { academyUser } from "@/lib/academy/core";
import { recordIncident } from "@/lib/academy/assessment";
import { rateLimit } from "@/lib/security";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await academyUser();
  if (!u || u.staff) return NextResponse.json({ level: "none" }, { status: 401 });
  if (!(await rateLimit("academy-incident", 60, 600))) return NextResponse.json({ level: "none" }, { status: 429 });
  const { id } = await params;
  let body: { type?: unknown; durationMs?: unknown } = {};
  try { body = await req.json(); } catch { /* empty */ }
  const r = await recordIncident(u.user.id, id, String(body.type ?? ""), Number(body.durationMs) || 0);
  return NextResponse.json(r ?? { level: "none" }, { headers: { "cache-control": "no-store" } });
}
