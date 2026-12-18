import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { ArticleView } from "@/components/ArticleView";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const a = await db.article.findUnique({ where: { slug } });
  if (!a || a.type === "RESEARCH") return null;
  const now = new Date();
  const live = (a.status === "PUBLISHED" && (!a.publishAt || a.publishAt <= now)) || (a.status === "SCHEDULED" && !!a.publishAt && a.publishAt <= now);
  if (!live && !(await canPreview())) return null;
  return { a, live };
}

export async function generateMetadata({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) return {};
  return pageMetadata({ title: r.a.seoTitle || r.a.title, description: r.a.seoDescription || r.a.excerpt, path: `/learn/${r.a.slug}`, type: "article", image: r.a.coverImage || undefined, noindex: !r.live });
}

export default async function LearnArticlePage({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const path = `/learn/${r.a.slug}`;
  const lessons = r.a.type === "COURSE" ? await db.lesson.findMany({ where: { courseSlug: r.a.slug, published: true }, orderBy: { position: "asc" }, select: { id: true, title: true } }) : [];
  return <ArticleView a={r.a} path={path} preview={!r.live} lessons={lessons} crumbs={[{ name: "Learning and Resources", path: "/learn" }, { name: r.a.title, path }]} />;
}
