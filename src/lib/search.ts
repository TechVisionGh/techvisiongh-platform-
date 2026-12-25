import { db } from "./db";
import { liveArticleWhere } from "./queries";

export type Hit = { title: string; href: string; summary: string; meta?: string };
export type HitGroup = { key: string; label: string; hits: Hit[] };

/** Site-wide search across published content only. MySQL's default collation makes matching case-insensitive. */
export async function siteSearch(raw: string): Promise<HitGroup[]> {
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const has = (field: string) => ({ [field]: { contains: q } });
  const [products, projects, services, businesses, articles, releases, lessons] = await Promise.all([
    db.product.findMany({ where: { published: true, OR: [has("name"), has("summary"), has("body"), has("platform")] }, take: 10 }),
    db.project.findMany({ where: { published: true, confidential: false, OR: [has("name"), has("summary"), has("industry"), has("clientName"), has("problem")] }, take: 10 }),
    db.service.findMany({ where: { published: true, OR: [has("name"), has("summary"), has("audience"), has("body")] }, take: 10 }),
    db.business.findMany({ where: { published: true, OR: [has("name"), has("tagline"), has("description")] }, take: 10 }),
    db.article.findMany({ where: { AND: [liveArticleWhere(), { OR: [has("title"), has("excerpt"), has("body"), has("category")] }] }, take: 15 }),
    db.release.findMany({
      where: { approved: true, withdrawn: false, product: { published: true }, OR: [has("version"), has("notes"), has("title")] },
      include: { product: { select: { name: true, slug: true } } },
      orderBy: { publishedAt: "desc" },
      take: 200,
    }),
    db.lesson.findMany({ where: { published: true, OR: [has("title"), has("body")] }, take: 10 }),
  ]);
  const short = (s: string) => (s.length > 180 ? `${s.slice(0, 177).replace(/\s+\S*$/, "")}…` : s);

  const groups: HitGroup[] = [
    { key: "products", label: "Software", hits: products.map((p) => ({ title: p.name, href: `/downloads/${p.slug}`, summary: short(p.summary), meta: p.platform })) },
    { key: "businesses", label: "Platforms", hits: businesses.map((b) => ({ title: b.name, href: `/ecosystem/${b.slug}`, summary: short(b.tagline || b.description) })) },
    { key: "projects", label: "Projects and case studies", hits: projects.map((p) => ({ title: p.name, href: `/projects/${p.slug}`, summary: short(p.summary) })) },
    { key: "services", label: "Services", hits: services.map((s) => ({ title: s.name, href: `/services/${s.slug}`, summary: short(s.summary) })) },
    {
      key: "research",
      label: "Research",
      hits: articles.filter((a) => a.type === "RESEARCH").map((a) => ({ title: a.title, href: `/accessibility-innovation/research/${a.slug}`, summary: short(a.excerpt) })),
    },
    {
      key: "learning",
      label: "Courses, guides and articles",
      hits: [
        ...articles.filter((a) => a.type !== "RESEARCH").map((a) => ({ title: a.title, href: `/learn/${a.slug}`, summary: short(a.excerpt), meta: a.category })),
        ...lessons.map((l) => ({ title: l.title, href: `/learn/${l.courseSlug}/${l.id}`, summary: short(l.body.replace(/[#*_`>\[\]()]/g, "")), meta: "Lesson" })),
      ],
    },
    {
      key: "releases",
      label: "Release notes",
      // Only each product's newest release is shown; older versions are not offered on the site.
      hits: releases.filter((r, i) => releases.findIndex((x) => x.productId === r.productId) === i).map((r) => ({ title: `${r.product.name}: release notes`, href: `/downloads/${r.product.slug}`, summary: short(r.notes.replace(/[#*_`>\[\]()]/g, "") || r.title) })),
    },
  ];
  return groups.filter((g) => g.hits.length);
}
