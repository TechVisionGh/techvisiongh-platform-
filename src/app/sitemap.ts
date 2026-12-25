import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import { liveArticleWhere } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = [
    "", "/about", "/about/founder", "/about/founder/cv", "/ecosystem", "/projects", "/services", "/accessibility-innovation", "/downloads", "/learn", "/academy", "/academy/verify",
    "/contact", "/start-a-project", "/start-a-project/estimate", "/free-accessibility-check", "/share-your-experience", "/apps", "/instalments", "/paylock-guide", "/paylock-apply", "/paylock-developers", "/privacy", "/terms", "/accessibility-statement", "/security", "/support-policy",
  ].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 }));

  try {
    const [businesses, projects, services, products, articles, courses] = await Promise.all([
      db.business.findMany({ where: { published: true }, select: { slug: true, updatedAt: true, logoUrl: true } }),
      db.project.findMany({ where: { published: true, confidential: false }, select: { slug: true, updatedAt: true, coverImage: true } }),
      db.service.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
      db.product.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
      db.article.findMany({ where: liveArticleWhere(), select: { slug: true, type: true, updatedAt: true, coverImage: true } }),
      db.course.findMany({ where: { published: true, archived: false }, select: { slug: true, updatedAt: true } }),
    ]);
    const abs = (src: string) => (src.startsWith("http") ? src : `${SITE_URL}${src}`);
    return [
      ...fixed,
      ...businesses.map((b) => ({ url: `${SITE_URL}/ecosystem/${b.slug}`, lastModified: b.updatedAt, images: b.logoUrl ? [abs(b.logoUrl)] : undefined })),
      ...projects.map((p) => ({ url: `${SITE_URL}/projects/${p.slug}`, lastModified: p.updatedAt, images: p.coverImage ? [abs(p.coverImage)] : undefined })),
      ...services.map((s) => ({ url: `${SITE_URL}/services/${s.slug}`, lastModified: s.updatedAt })),
      ...products.map((p) => ({ url: `${SITE_URL}/downloads/${p.slug}`, lastModified: p.updatedAt })),
      ...courses.map((c) => ({ url: `${SITE_URL}/academy/courses/${c.slug}`, lastModified: c.updatedAt })),
      ...articles.map((a) => ({
        url: `${SITE_URL}${a.type === "RESEARCH" ? "/accessibility-innovation/research" : "/learn"}/${a.slug}`,
        lastModified: a.updatedAt,
        images: a.coverImage ? [abs(a.coverImage)] : undefined,
      })),
    ];
  } catch {
    return fixed;
  }
}
