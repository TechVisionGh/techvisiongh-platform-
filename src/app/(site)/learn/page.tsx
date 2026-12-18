import Link from "next/link";
import type { ArticleType } from "@prisma/client";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/content";
import { liveArticleWhere } from "@/lib/queries";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "Learning and resources",
  description: "Courses, guides and articles from Tech Vision GH and its Filipika learning platform on screen readers, web design, computer literacy, music technology and digital entrepreneurship.",
  path: "/learn",
});

const TYPE_LABEL: Record<ArticleType, string> = { COURSE: "Courses", GUIDE: "Guides and documentation", ARTICLE: "Articles", ANNOUNCEMENT: "Announcements", RESEARCH: "Research" };

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const items = await db.article.findMany({
    where: {
      AND: [liveArticleWhere(), { type: { not: "RESEARCH" } }, ...(q ? [{ OR: [{ title: { contains: q } }, { excerpt: { contains: q } }, { category: { contains: q } }] }] : [])],
    },
    orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }],
  });
  // Only categories with published content are shown; unfinished categories stay hidden.
  const byCat = new Map<string, typeof items>();
  for (const a of items) {
    const cat = a.category || TYPE_LABEL[a.type];
    byCat.set(cat, [...(byCat.get(cat) ?? []), a]);
  }
  const groups = [...byCat.entries()];
  const filipika = await db.business.findFirst({ where: { slug: "filipika", published: true }, select: { websiteUrl: true, tagline: true } });
  const slug = (c: string) => c.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Learning and Resources", path: "/learn" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Learning and resources" title="Learn with Tech Vision GH">
          Courses, tutorials and documentation, written to work with screen readers. Every video comes with a transcript.
        </PageIntro>
      </div>
      {filipika && (
        <section aria-labelledby="filipika" className="card mt-10 grid gap-4 p-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 id="filipika" className="text-2xl">Full courses on Filipika</h2>
            <p className="mt-2 text-muted">
              Filipika, our learning platform, teaches Windows, Microsoft Office, Google Workspace, Zoom and Teams through the screen reader, in 14 course modules with financial aid available.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={filipika.websiteUrl} className="btn btn-primary" rel="noopener">Browse courses on Filipika<span className="sr-only"> (filipika.org)</span></a>
            <Link href="/ecosystem/filipika" className="btn btn-ghost">About Filipika</Link>
          </div>
        </section>
      )}
      <form role="search" method="get" className="mt-12 flex max-w-xl items-end gap-3">
        <div className="field flex-1"><label htmlFor="learn-q">Search resources</label><input id="learn-q" name="q" type="search" defaultValue={q} className="input" /></div>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>
      {items.length === 0 && (
        <p className="mt-12 text-lg">{q ? "Nothing matches that search yet." : "New courses and articles are being prepared. Subscribe at the bottom of this page to hear when they are published."}</p>
      )}
      {groups.length > 1 && (
        <nav aria-label="Categories" className="mt-10">
          <ul className="flex flex-wrap gap-2">{groups.map(([cat, list]) => <li key={cat}><a href={`#c-${slug(cat)}`} className="chip text-ink no-underline">{cat} ({list.length})</a></li>)}</ul>
        </nav>
      )}
      {groups.map(([cat, group]) => {
        return (
          <section key={cat} aria-labelledby={`c-${slug(cat)}`} className="mt-14">
            <h2 id={`c-${slug(cat)}`} className="text-2xl md:text-3xl">{cat}</h2>
            <ul className="mt-6 border-t border-ink">
              {group.map((a) => (
                <li key={a.id} className="grid gap-2 border-b border-line py-6 md:grid-cols-[10rem_1fr]">
                  <span className="font-mono text-sm text-muted">{formatDate(a.publishAt ?? a.createdAt)}</span>
                  <div>
                    <h3 className="text-xl md:text-2xl"><Link href={`/learn/${a.slug}`}>{a.title}</Link></h3>
                    <p className="text-sm text-muted">{TYPE_LABEL[a.type].replace(/s$/, "")}</p>
                    <p className="mt-1 text-muted">{a.excerpt}</p>
                    {a.type === "COURSE" && <p className="mt-2 text-sm">{a.isPaid ? a.priceLabel || "Paid" : "Free"}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
