import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { VideoBlock } from "@/components/VideoBlock";

type Props = { params: Promise<{ slug: string; lessonId: string }> };

async function load(slug: string, lessonId: string) {
  const preview = await canPreview();
  const course = await db.article.findUnique({ where: { slug } });
  if (!course || course.type !== "COURSE" || (course.status !== "PUBLISHED" && !preview)) return null;
  const lessons = await db.lesson.findMany({ where: { courseSlug: slug, ...(preview ? {} : { published: true }) }, orderBy: { position: "asc" } });
  const i = lessons.findIndex((l) => l.id === lessonId);
  if (i < 0) return null;
  return { course, lesson: lessons[i], prev: lessons[i - 1] ?? null, next: lessons[i + 1] ?? null, n: i + 1, total: lessons.length };
}

export async function generateMetadata({ params }: Props) {
  const p = await params;
  const r = await load(p.slug, p.lessonId);
  if (!r) return {};
  return pageMetadata({ title: `${r.lesson.title} | ${r.course.title}`, description: `Lesson ${r.n} of ${r.total} in ${r.course.title}.`, path: `/learn/${p.slug}/${p.lessonId}`, noindex: !r.lesson.published });
}

export default async function LessonPage({ params }: Props) {
  const p = await params;
  const r = await load(p.slug, p.lessonId);
  if (!r) notFound();
  const base = `/learn/${r.course.slug}`;
  return (
    <article className="shell py-12">
      <Breadcrumbs items={[{ name: "Learning and Resources", path: "/learn" }, { name: r.course.title, path: base }, { name: r.lesson.title, path: `${base}/${r.lesson.id}` }]} />
      <p className="mt-8 text-sm font-semibold uppercase tracking-wider text-muted">Lesson {r.n} of {r.total}</p>
      <h1 className="mt-2 text-3xl md:text-5xl">{r.lesson.title}</h1>
      {r.lesson.videoUrl && <div className="mt-8 max-w-4xl"><VideoBlock url={r.lesson.videoUrl} title={r.lesson.title} transcript={r.lesson.transcript} /></div>}
      <div className="prose-tv mt-10 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(r.lesson.body) }} />
      {r.lesson.fileUrl && <p className="mt-8"><a href={r.lesson.fileUrl} className="btn btn-ghost">Download: {r.lesson.fileLabel || "lesson materials"}</a></p>}
      <nav aria-label="Lessons" className="mt-12 flex flex-wrap justify-between gap-4 border-t border-line pt-6">
        {r.prev ? <Link href={`${base}/${r.prev.id}`} className="btn btn-ghost">Previous: {r.prev.title}</Link> : <span />}
        {r.next ? <Link href={`${base}/${r.next.id}`} className="btn btn-primary">Next: {r.next.title}</Link> : <Link href={base} className="btn btn-primary">Back to the course</Link>}
      </nav>
    </article>
  );
}
