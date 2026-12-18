import { db } from "../db";
import { gallery } from "../content";

export type Issue = { severity: "error" | "warning"; where: string; href: string; problem: string; suggestion: string };

/** Finds missing metadata, duplicate titles, images without text alternatives and broken internal links. */
export async function seoAudit(): Promise<Issue[]> {
  const issues: Issue[] = [];
  const [businesses, projects, services, products, articles, redirects] = await Promise.all([
    db.business.findMany({ where: { published: true } }),
    db.project.findMany({ where: { published: true, confidential: false } }),
    db.service.findMany({ where: { published: true } }),
    db.product.findMany({ where: { published: true } }),
    db.article.findMany({ where: { status: { in: ["PUBLISHED", "SCHEDULED"] } } }),
    db.redirect.findMany(),
  ]);

  type Page = { title: string; seoTitle: string; seoDescription: string; path: string; edit: string; texts: string[] };
  const pages: Page[] = [
    ...businesses.map((b) => ({ title: b.name, seoTitle: b.seoTitle, seoDescription: b.seoDescription, path: `/ecosystem/${b.slug}`, edit: `/admin/r/businesses/${b.id}`, texts: [b.description] })),
    ...projects.map((p) => ({ title: p.name, seoTitle: p.seoTitle, seoDescription: p.seoDescription, path: `/projects/${p.slug}`, edit: `/admin/r/projects/${p.id}`, texts: [p.problem, p.objectives, p.approach, p.architecture, p.experience, p.accessibility, p.challenges, p.solutions, p.outcomes] })),
    ...services.map((s) => ({ title: s.name, seoTitle: s.seoTitle, seoDescription: s.seoDescription, path: `/services/${s.slug}`, edit: `/admin/r/services/${s.id}`, texts: [s.body] })),
    ...products.map((p) => ({ title: p.name, seoTitle: p.seoTitle, seoDescription: p.seoDescription, path: `/downloads/${p.slug}`, edit: `/admin/r/products/${p.id}`, texts: [p.body, p.installation, p.systemRequirements, p.knownIssues] })),
    ...articles.map((a) => ({ title: a.title, seoTitle: a.seoTitle, seoDescription: a.seoDescription, path: a.type === "RESEARCH" ? `/accessibility-innovation/research/${a.slug}` : `/learn/${a.slug}`, edit: `/admin/r/articles/${a.id}`, texts: [a.body, a.transcript] })),
  ];

  const titles = new Map<string, Page[]>();
  for (const p of pages) {
    const t = (p.seoTitle || p.title).trim().toLowerCase();
    titles.set(t, [...(titles.get(t) ?? []), p]);
    if (!p.seoDescription) issues.push({ severity: "warning", where: p.title, href: p.edit, problem: "No search description.", suggestion: "Write one or two factual sentences (about 150 characters) saying what the page offers." });
    else if (p.seoDescription.length > 170) issues.push({ severity: "warning", where: p.title, href: p.edit, problem: `Search description is ${p.seoDescription.length} characters.`, suggestion: "Shorten to about 150 characters so it is not cut off in results." });
    if (p.seoTitle && p.seoTitle.length > 65) issues.push({ severity: "warning", where: p.title, href: p.edit, problem: `Search title is ${p.seoTitle.length} characters.`, suggestion: "Shorten to about 60 characters, with the most important words first." });
  }
  for (const [t, list] of titles) {
    if (list.length > 1) for (const p of list) issues.push({ severity: "error", where: p.title, href: p.edit, problem: `Title "${t}" is used by ${list.length} pages.`, suggestion: "Give each page a unique title." });
  }

  // Images without text alternatives
  for (const b of businesses) if (b.logoUrl && !b.logoAlt) issues.push({ severity: "error", where: b.name, href: `/admin/r/businesses/${b.id}`, problem: "Logo has no text alternative.", suggestion: `Use the business name, for example "${b.name} logo".` });
  for (const p of projects) {
    if (p.coverImage && !p.coverAlt) issues.push({ severity: "error", where: p.name, href: `/admin/r/projects/${p.id}`, problem: "Cover image has no text alternative.", suggestion: "Describe what the image shows." });
    for (const g of gallery(p.gallery)) if (!g.alt) issues.push({ severity: "error", where: p.name, href: `/admin/r/projects/${p.id}`, problem: `Screenshot ${g.src} has no text alternative.`, suggestion: "Add a description after a | on its line." });
  }
  for (const a of articles) {
    if (a.coverImage && !a.coverAlt) issues.push({ severity: "error", where: a.title, href: `/admin/r/articles/${a.id}`, problem: "Cover image has no text alternative.", suggestion: "Describe what the image shows." });
    if (a.videoUrl && !a.transcript) issues.push({ severity: "error", where: a.title, href: `/admin/r/articles/${a.id}`, problem: "Video has no transcript.", suggestion: "Add a transcript so the content is available without the video." });
  }

  // Internal links in content that point nowhere
  const known = new Set<string>([
    "/", "/about", "/about/founder", "/ecosystem", "/projects", "/services", "/accessibility-innovation", "/downloads", "/learn", "/contact", "/start-a-project",
    "/privacy", "/terms", "/accessibility-statement", "/security", "/support-policy", "/portal",
    ...pages.map((p) => p.path), ...redirects.map((r) => r.fromPath),
  ]);
  for (const p of pages) {
    for (const text of p.texts) {
      for (const m of (text ?? "").matchAll(/\]\((\/[^)\s#?]*)/g)) {
        const target = m[1].replace(/\/$/, "") || "/";
        if (!known.has(target)) issues.push({ severity: "error", where: p.title, href: p.edit, problem: `Broken internal link to ${target}.`, suggestion: "Correct the address or add a redirect." });
      }
    }
  }

  // Orphans: published records that are not reachable from listing pages
  for (const p of projects) {
    if (p.ownership === "CLIENT" && !p.clientApproved) issues.push({ severity: "error", where: p.name, href: `/admin/r/projects/${p.id}`, problem: "Client project is published without recorded client approval.", suggestion: "Record approval or unpublish." });
  }
  return issues;
}
