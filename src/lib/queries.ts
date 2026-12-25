import { db } from "./db";

/** Articles visible to the public: published, or scheduled with a publish time in the past. */
export function liveArticleWhere() {
  const now = new Date();
  return {
    OR: [
      { status: "PUBLISHED" as const, OR: [{ publishAt: null }, { publishAt: { lte: now } }] },
      { status: "SCHEDULED" as const, publishAt: { lte: now } },
    ],
  };
}

export async function latestDevelopments(limit = 6) {
  const [releases, articles] = await Promise.all([
    db.release.findMany({
      where: { approved: true, withdrawn: false, product: { published: true } },
      orderBy: { publishedAt: "desc" },
      take: 200,
      include: { product: { select: { name: true, slug: true } } },
    }),
    db.article.findMany({ where: liveArticleWhere(), orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }], take: limit }),
  ]);
  // One entry per product: its newest release. Older versions are not offered anywhere on the site.
  const newest = releases.filter((r, i) => releases.findIndex((x) => x.productId === r.productId) === i);
  const items = [
    ...newest.map((r) => ({
      kind: "Release" as const,
      title: `${r.product.name} ${r.version}`,
      href: `/downloads/${r.product.slug}`,
      date: r.publishedAt,
    })),
    ...articles.map((a) => ({
      kind: a.type === "RESEARCH" ? ("Research" as const) : a.type === "COURSE" ? ("Course" as const) : ("Article" as const),
      title: a.title,
      href: a.type === "RESEARCH" ? `/accessibility-innovation/research/${a.slug}` : `/learn/${a.slug}`,
      date: a.publishAt ?? a.createdAt,
    })),
  ];
  return items.sort((x, y) => y.date.getTime() - x.date.getTime()).slice(0, limit);
}
