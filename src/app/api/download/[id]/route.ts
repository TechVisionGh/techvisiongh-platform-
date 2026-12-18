import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { safeUrl } from "@/lib/security";

/** Counts a download made through this site, then sends the visitor to the official file. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await db.release.findUnique({ where: { id }, include: { product: { select: { published: true, githubRepo: true } } } });
  if (!r || !r.approved || r.withdrawn || !r.product.published) return new NextResponse("Not found", { status: 404 });
  // Only GitHub release files for the product's own repository are served; nothing else can be swapped in.
  const repo = r.product.githubRepo.toLowerCase();
  const asset = safeUrl(r.assetUrl);
  const assetOk = !!asset && !!repo && asset.toLowerCase().startsWith(`https://github.com/${repo}/releases/download/`);
  const target = assetOk ? asset : safeUrl(r.pageUrl);
  if (!target || !/^https:\/\/github\.com\//.test(target)) {
    return new NextResponse("Download is not available", { status: 404 });
  }
  await db.release.update({ where: { id }, data: { downloads: { increment: 1 } } }).catch(() => {});
  return NextResponse.redirect(target, 302);
}
