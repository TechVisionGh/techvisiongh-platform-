import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!(await rateLimit("vitals", 300, 3600))) return new NextResponse(null, { status: 204 });
    const d = (await req.json()) as { name?: unknown; value?: unknown; path?: unknown };
    const name = String(d.name);
    const value = Number(d.value);
    const path = typeof d.path === "string" ? d.path.slice(0, 255) : "";
    if (["LCP", "INP", "CLS"].includes(name) && Number.isFinite(value) && value >= 0 && value < 600000 && path.startsWith("/")) {
      await db.webVital.create({ data: { name, value, path } });
    }
  } catch {
    /* never break the page */
  }
  return new NextResponse(null, { status: 204 });
}
