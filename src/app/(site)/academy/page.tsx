import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { publicCourseWhere, ACADEMY, academyUser } from "@/lib/academy/core";
import { formatGhs } from "@/lib/academy/money";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { AcademyNav } from "@/components/academy/AcademyNav";

export const metadata = pageMetadata({
  title: `${ACADEMY}: computer courses for blind and visually impaired learners`,
  description: "Learn Windows, Microsoft Office, the web, Google Workspace, Zoom and more with a screen reader. Audio-friendly lessons, quizzes and certificates you can verify, from Tech Vision GH and Filipika.",
  path: "/academy",
});

export default async function AcademyHome({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [courses, u] = await Promise.all([
    db.course.findMany({
      where: { ...publicCourseWhere, ...(q ? { OR: [{ title: { contains: q } }, { summary: { contains: q } }, { category: { contains: q } }] } : {}) },
      orderBy: [{ programme: "asc" }, { programmeOrder: "asc" }, { position: "asc" }],
      include: { _count: { select: { modules: true } }, modules: { select: { _count: { select: { lessons: true } } } } },
    }),
    academyUser(),
  ]);
  const enrolled = u ? new Set((await db.enrollment.findMany({ where: { userId: u.user.id }, select: { courseId: true } })).map((e) => e.courseId)) : new Set<string>();
  const groups = new Map<string, typeof courses>();
  for (const c of courses) groups.set(c.programme || "Courses", [...(groups.get(c.programme || "Courses") ?? []), c]);
  return (
    <>
      <AcademyNav current="courses" />
      <div className="shell py-14">
        <Breadcrumbs items={[{ name: "Academy", path: "/academy" }]} />
        <div className="mt-10">
          <PageIntro eyebrow={`${ACADEMY} · with Filipika`} title="Learn the computer with your screen reader">
            Step-by-step courses written for JAWS, NVDA and Narrator users. Every lesson is text first, so it works with speech and braille, and some come with audio.
          </PageIntro>
        </div>
        <ul className="mt-10 grid gap-4 md:grid-cols-3" aria-label="How the Academy works">
          <li className="card p-5"><h2 className="text-xl">Learn at your pace</h2><p className="mt-2 text-muted">Your place is saved after each lesson, on any device. Start where you left off.</p></li>
          <li className="card p-5"><h2 className="text-xl">Check what you know</h2><p className="mt-2 text-muted">Quizzes and examinations are marked on our server and work fully from the keyboard.</p></li>
          <li className="card p-5"><h2 className="text-xl">Earn a certificate</h2><p className="mt-2 text-muted">Finish a course to get a certificate with a number and QR code anyone can verify.</p></li>
        </ul>
        <form role="search" method="get" className="mt-12 flex max-w-xl items-end gap-3">
          <div className="field flex-1"><label htmlFor="ac-q">Search courses</label><input id="ac-q" name="q" type="search" defaultValue={q} className="input" /></div>
          <button className="btn btn-primary" type="submit">Search</button>
        </form>
        <section aria-labelledby="courses" className="mt-12">
          <h2 id="courses" className="text-3xl">{q ? `Courses matching "${q}"` : "Courses"}</h2>
          {courses.length === 0 && (
            <p className="mt-4 text-lg text-muted">{q ? "No courses match that search." : "The first courses are being prepared. Create an account and we will email you when they open."}</p>
          )}
          {[...groups.entries()].map(([prog, list]) => (
            <div key={prog} className="mt-8">
              {groups.size > 1 || prog !== "Courses" ? <h3 className="text-2xl">{prog} <span className="text-base font-normal text-muted">({list.length} {list.length === 1 ? "course" : "courses"})</span></h3> : null}
              <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {list.map((c) => {
                  const lessons = c.modules.reduce((n, m) => n + m._count.lessons, 0);
                  return (
                    <li key={c.id} className="card flex flex-col p-5">
                      <p className="font-mono text-xs uppercase tracking-widest text-muted">{c.programme && c.programmeOrder ? `Course ${c.programmeOrder}` : c.category || c.level}</p>
                      <h4 className="mt-2 text-xl"><Link href={`/academy/courses/${c.slug}`}>{c.title}</Link></h4>
                      <p className="mt-2 flex-1 text-muted">{c.summary}</p>
                      <p className="mt-4 text-sm">{c._count.modules} modules · {lessons} lessons · {c.level}</p>
                      <p className="mt-1 font-semibold">{enrolled.has(c.id) ? "Enrolled" : formatGhs(c.pricePesewas)}{!enrolled.has(c.id) && c.pricePesewas > 0 && c.aidAvailable ? " · financial aid available" : ""}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
