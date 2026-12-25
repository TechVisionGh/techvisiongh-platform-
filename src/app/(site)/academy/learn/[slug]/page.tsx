import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { courseOutline, enrollmentFor, progressFor, requireStudent } from "@/lib/academy/core";
import { finalExamRules } from "@/lib/academy/assessment";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AcademyNav, ProgressBar } from "@/components/academy/AcademyNav";
import { startQuizAction } from "../../actions";

export const metadata = pageMetadata({ title: "Course", description: "Your course.", path: "/academy", noindex: true });

export default async function LearnHome({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ finished?: string }> }) {
  const { slug } = await params;
  const { finished } = await searchParams;
  const u = await requireStudent(`/academy/learn/${slug}`);
  const o = await courseOutline(slug, u.staff);
  if (!o) notFound();
  const enrolled = u.staff ? null : await enrollmentFor(u.user.id, o.id);
  if (!enrolled && !u.staff) redirect(`/academy/courses/${slug}`);
  const p = await progressFor(u.user.id, o);
  const rules = p.examOn ? await finalExamRules(u.user.id, o) : null;
  const resume = enrolled?.lastLessonId && p.lessons.some((l) => l.id === enrolled.lastLessonId) ? p.next : p.next;
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell py-14">
        <Breadcrumbs items={[{ name: "Academy", path: "/academy" }, { name: "My Academy", path: "/academy/dashboard" }, { name: o.title, path: `/academy/learn/${o.slug}` }]} />
        <h1 className="mt-10 text-4xl">{o.title}</h1>
        {finished && !p.complete && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">Lesson done. You have finished the last lesson in the list.</p>}
        <div className="mt-6 max-w-xl"><ProgressBar percent={p.percent} label={`${p.lessonsDone} of ${p.total} lessons done`} /></div>
        <section aria-labelledby="next" className="card mt-8 max-w-3xl p-6">
          <h2 id="next" className="text-2xl">What to do next</h2>
          <div className="mt-3">
            {p.cert ? (
              <p>You have finished this course. <Link href={`/academy/certificates/${p.cert.code}`} className="btn btn-primary ml-2">View your certificate</Link></p>
            ) : p.examHeld ? (
              <p>Your final examination is being reviewed by our team. We will email you the result.</p>
            ) : resume ? (
              <p><Link href={`/academy/learn/${o.slug}/${resume.id}`} className="btn btn-primary">{p.lessonsDone ? "Continue" : "Start"}: {resume.title}</Link></p>
            ) : !p.quizzesOk ? (
              <p>Pass the module quizzes marked below to finish the course.</p>
            ) : p.examOn && rules ? (
              rules.left <= 0 ? <p>You have used all {o.examAttempts} examination attempts. Contact us if you need help.</p>
                : rules.waitUntil ? <p>You can try the examination again after {rules.waitUntil.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}.</p>
                : <p><Link href={`/academy/examinations/start/${o.slug}`} className="btn btn-primary">Take the final examination</Link></p>
            ) : (
              <p>All done.</p>
            )}
          </div>
        </section>
        <section aria-labelledby="contents" className="mt-12">
          <h2 id="contents" className="text-3xl">Contents</h2>
          <ol className="mt-4 grid gap-6">
            {o.modules.map((m, i) => {
              const done = m.lessons.filter((l) => p.doneSet.has(l.id)).length;
              return (
                <li key={m.id}>
                  <h3 className="text-2xl">Module {i + 1}: {m.title} <span className="text-base font-normal text-muted">({done} of {m.lessons.length} done)</span></h3>
                  <ol className="mt-3 grid gap-1 pl-1">
                    {m.lessons.map((l) => (
                      <li key={l.id} className="flex items-baseline gap-2">
                        <span aria-hidden="true" className="w-5 shrink-0">{p.doneSet.has(l.id) ? "✓" : "○"}</span>
                        <Link href={`/academy/learn/${o.slug}/${l.id}`} className="underline">{l.title}</Link>
                        <span className="sr-only">{p.doneSet.has(l.id) ? ", done" : ", not done yet"}</span>
                        {l.minutes ? <span className="text-sm text-muted">{l.minutes} min</span> : null}
                      </li>
                    ))}
                  </ol>
                  {m._count.questions > 0 && (
                    <form action={startQuizAction} className="mt-3">
                      <input type="hidden" name="course" value={o.slug} />
                      <input type="hidden" name="module" value={m.id} />
                      <button className="btn btn-ghost" type="submit">{p.passedModules.has(m.id) ? "Quiz passed. Take it again" : "Take the module quiz"}<span className="sr-only">: {m.title}</span></button>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}
