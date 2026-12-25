import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { academyUser } from "@/lib/academy/core";
import { readAnswers, saveAnswers } from "@/lib/academy/assessment";
import { rateLimit } from "@/lib/security";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await academyUser();
  if (!u || u.staff) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await rateLimit("academy-autosave", 120, 600))) return NextResponse.json({ ok: false }, { status: 429 });
  const { id } = await params;
  const a = await db.examAttempt.findFirst({ where: { id, userId: u.user.id, status: "OPEN" } });
  if (!a) return NextResponse.json({ ok: false }, { status: 404 });
  const ok = await saveAnswers(u.user.id, a.id, readAnswers(a, await req.formData()));
  return NextResponse.json({ ok }, { status: ok ? 200 : 409, headers: { "cache-control": "no-store" } });
}
