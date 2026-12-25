import type { PrismaClient, Prisma } from "@prisma/client";

/** Filipika is no longer Tech Vision GH's learning platform: remove it and send its old page to the Academy. */
export async function removeFilipika(db: PrismaClient) {
  await db.business.deleteMany({ where: { slug: "filipika" } });
  await db.redirect.upsert({ where: { fromPath: "/ecosystem/filipika" }, update: { toPath: "/academy" }, create: { fromPath: "/ecosystem/filipika", toPath: "/academy" } });
  const site = await db.setting.findUnique({ where: { key: "site" } });
  if (site) {
    const fix = (v: unknown): unknown =>
      typeof v === "string" ? v.replace(/ and the Filipika learning platform/g, " and Tech Vision GH Academy").replace(/Filipika( learning platform)?/g, "Tech Vision GH Academy")
        : Array.isArray(v) ? v.map(fix)
        : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]))
        : v;
    await db.setting.update({ where: { key: "site" }, data: { value: fix(site.value) as Prisma.InputJsonValue } });
  }
}
