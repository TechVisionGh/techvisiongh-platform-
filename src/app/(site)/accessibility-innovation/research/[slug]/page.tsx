import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { ArticleView } from "@/components/ArticleView";

type Props = { params: Promise<{ slug: string }> };

function isLive(a: { status: string; publishAt: Date | null }) {
  const now = new Date();
  return (a.status === "PUBLISHED" && (!a.publishAt || a.publishAt <= now)) || (a.status === "SCHEDULED" && !!a.publishAt && a.publishAt <= now);
}

async function load(slug: string) {
  const a = await db.article.findUnique({ where: { slug } });
  if (!a || a.type !== "RESEARCH") return null;
  const live = isLive(a);
  if (!live && !(await canPreview())) return null;
  return { a, live };
}

export async function generateMetadata({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) return {};
  return pageMetadata({ title: r.a.seoTitle || r.a.title, description: r.a.seoDescription || r.a.excerpt, path: `/accessibility-innovation/research/${r.a.slug}`, type: "article", noindex: !r.live });
}

export default async function ResearchPage({ params }: Props) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const path = `/accessibility-innovation/research/${r.a.slug}`;
  return <ArticleView a={r.a} path={path} preview={!r.live} crumbs={[{ name: "Accessibility and Innovation", path: "/accessibility-innovation" }, { name: r.a.title, path }]} />;
}
