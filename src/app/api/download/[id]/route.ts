import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { safeUrl } from "@/lib/security";

/** Counts a download made through this site, then sends the visitor to the official file. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await db.release.findUnique({ where: { id }, include: { product: { select: { published: true } } } });
  if (!r || !r.approved || r.withdrawn || !r.product.published) return new NextResponse("Not found", { status: 404 });
  const target = safeUrl(r.assetUrl) || safeUrl(r.pageUrl);
  if (!target || !/^https:\/\/(github\.com|objects\.githubusercontent\.com)\//.test(target)) {
    return new NextResponse("Download is not available", { status: 404 });
  }
  await db.release.update({ where: { id }, data: { downloads: { increment: 1 } } }).catch(() => {});
  return NextResponse.redirect(target, 302);
}
