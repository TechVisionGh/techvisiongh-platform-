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
  description: "Courses, guides and articles from Tech Vision GH on screen readers, web design, computer literacy, music technology and digital entrepreneurship.",
  path: "/learn",
});

const TYPES: { type: ArticleType; label: string }[] = [
  { type: "COURSE", label: "Courses" },
  { type: "GUIDE", label: "Guides and documentation" },
  { type: "ARTICLE", label: "Articles" },
  { type: "ANNOUNCEMENT", label: "Announcements" },
];

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const items = await db.article.findMany({
    where: {
      AND: [liveArticleWhere(), { type: { not: "RESEARCH" } }, ...(q ? [{ OR: [{ title: { contains: q } }, { excerpt: { contains: q } }, { category: { contains: q } }] }] : [])],
    },
    orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }],
  });
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Learning and Resources", path: "/learn" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Learning and resources" title="Learn with Tech Vision GH">
          Courses, guides and articles, written to work with screen readers. Videos include captions and transcripts.
        </PageIntro>
      </div>
      <form role="search" method="get" className="mt-12 flex max-w-xl items-end gap-3">
        <div className="field flex-1"><label htmlFor="learn-q">Search resources</label><input id="learn-q" name="q" type="search" defaultValue={q} className="input" /></div>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>
      {items.length === 0 && (
        <p className="mt-12 text-lg">{q ? "Nothing matches that search yet." : "New courses and articles are being prepared. Subscribe at the bottom of this page to hear when they are published."}</p>
      )}
      {TYPES.map(({ type, label }) => {
        const group = items.filter((i) => i.type === type);
        if (!group.length) return null;
        return (
          <section key={type} aria-labelledby={`t-${type}`} className="mt-16">
            <h2 id={`t-${type}`} className="text-3xl">{label}</h2>
            <ul className="mt-6 border-t border-ink">
              {group.map((a) => (
                <li key={a.id} className="grid gap-2 border-b border-line py-6 md:grid-cols-[10rem_1fr]">
                  <span className="font-mono text-sm text-muted">{formatDate(a.publishAt ?? a.createdAt)}</span>
                  <div>
                    <h3 className="font-display text-2xl"><Link href={`/learn/${a.slug}`}>{a.title}</Link></h3>
                    <p className="mt-1 text-muted">{a.excerpt}</p>
                    {type === "COURSE" && <p className="mt-2 text-sm">{a.isPaid ? a.priceLabel || "Paid" : "Free"}</p>}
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
