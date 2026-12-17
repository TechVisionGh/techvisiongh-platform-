import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!(await rateLimit("pv", 300, 3600))) return new NextResponse(null, { status: 204 });
    const data = (await req.json()) as { path?: unknown; device?: unknown };
    const path = typeof data.path === "string" ? data.path.slice(0, 255) : "";
    const device = ["mobile", "tablet", "desktop"].includes(String(data.device)) ? String(data.device) : "unknown";
    if (path.startsWith("/") && !path.startsWith("/admin") && !path.startsWith("/portal")) {
      await db.pageView.create({ data: { path, device } });
    }
  } catch {
    /* analytics must never break the page */
  }
  return new NextResponse(null, { status: 204 });
}
