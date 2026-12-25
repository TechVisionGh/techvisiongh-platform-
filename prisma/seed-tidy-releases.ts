import type { PrismaClient } from "@prisma/client";

/** One-off clean-up of the waiting list, matching tidyWaitingReleases in src/lib/github.ts. */
export async function tidyReleases(db: PrismaClient) {
  for (const p of await db.product.findMany({ select: { id: true } })) {
    const waiting = await db.release.findMany({ where: { productId: p.id, approved: false, withdrawn: false }, orderBy: { publishedAt: "desc" }, select: { id: true, channel: true, assetUrl: true } });
    const newestBeta = waiting.find((r) => r.channel === "BETA" && r.assetUrl);
    const drop = waiting.filter((r) => !r.assetUrl || (r.channel === "BETA" && r.id !== newestBeta?.id)).map((r) => r.id);
    if (drop.length) await db.release.updateMany({ where: { id: { in: drop } }, data: { withdrawn: true } });
  }
}
