import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { renderMarkdown } from "@/lib/content";
import { approveExamsAction, approveLessonsAction } from "../../../academy-actions";

export const metadata = { title: "Review AI-written content" };

export default async function Review({ searchParams }: { searchParams: Promise<{ lessons?: string; exams?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const [lessons, courses] = await Promise.all([
    db.courseLesson.findMany({ where: { aiDraft: true }, include: { module: { include: { course: { select: { title: true, slug: true } } } } }, orderBy: [{ module: { course: { programmeOrder: "asc" } } }, { module: { position: "asc" } }, { position: "asc" }] }),
    db.course.findMany({ where: { examDraft: true }, include: { questions: { where: { bank: "FINAL" }, orderBy: { position: "asc" } } }, orderBy: { programmeOrder: "asc" } }),
  ]);
  const opts = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  const corr = (v: unknown) => (Array.isArray(v) ? v.map(Number) : []);
  return (
    <div className="max-w-5xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">Review AI-written content</h1>
      <p className="mt-3 max-w-3xl text-muted">These lessons and examination questions were written by AI from the courses' own text. Students cannot see them until you approve them. Read them, correct anything in the lesson or question editors, then approve. Editing and saving a lesson also counts as approving it.</p>
      {sp.lessons && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">{sp.lessons} lessons approved and shown to students.</p>}
      {sp.exams && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">{sp.exams} final examinations approved and switched on.</p>}

      <section aria-labelledby="l-h" className="mt-10">
        <h2 id="l-h" className="text-3xl">Lessons waiting ({lessons.length})</h2>
        {lessons.length === 0 ? <p className="mt-3">Nothing waiting.</p> : (
          <form action={approveLessonsAction} className="mt-4">
            <ol className="grid gap-6">
              {lessons.map((l) => (
                <li key={l.id} className="card p-5">
                  <label className="flex items-start gap-3 text-lg font-semibold">
                    <input type="checkbox" name="ids" value={l.id} defaultChecked className="mt-1 h-5 w-5" />
                    <span>{l.module.course.title} › {l.module.title} › {l.title}</span>
                  </label>
                  <details className="mt-3">
                    <summary className="cursor-pointer underline">Read the lesson</summary>
                    <div className="prose-tv mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(l.body) }} />
                  </details>
                  <p className="mt-3"><Link href={`/admin/academy/lessons/${l.id}`} className="underline">Edit this lesson<span className="sr-only">: {l.title}</span></Link></p>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="submit" className="btn btn-primary">Approve the ticked lessons</button>
              <button type="submit" name="all" value="1" className="btn btn-ghost">Approve all lessons</button>
            </div>
          </form>
        )}
      </section>

      <section aria-labelledby="e-h" className="mt-14">
        <h2 id="e-h" className="text-3xl">Final examinations waiting ({courses.length})</h2>
        <p className="mt-2 text-muted">Each attempt picks questions at random from the bank and shuffles the answers. Approving switches the examination on: students then need to pass it to get their certificate, and the certificate becomes a certificate of achievement.</p>
        {courses.length === 0 ? <p className="mt-3">Nothing waiting.</p> : (
          <form action={approveExamsAction} className="mt-4">
            <ol className="grid gap-6">
              {courses.map((c) => (
                <li key={c.id} className="card p-5">
                  <label className="flex items-start gap-3 text-lg font-semibold">
                    <input type="checkbox" name="ids" value={c.id} defaultChecked className="mt-1 h-5 w-5" />
                    <span>{c.title}: {c.questions.length} questions, {c.examQuestions} per attempt, {c.examMinutes} minutes, pass mark {c.examPassMark}%</span>
                  </label>
                  <details className="mt-3">
                    <summary className="cursor-pointer underline">Read the questions and answers</summary>
                    <ol className="mt-3 grid gap-3 list-decimal pl-6">
                      {c.questions.map((q) => (
                        <li key={q.id}>
                          <p className="font-semibold">{q.prompt}{q.type === "multiple" ? " (more than one answer)" : ""}</p>
                          <ul className="list-disc pl-6">{opts(q.options).map((o, i) => <li key={i}>{o}{corr(q.correct).includes(i) ? " (correct)" : ""}</li>)}</ul>
                        </li>
                      ))}
                    </ol>
                  </details>
                  <p className="mt-3"><Link href={`/admin/academy/courses/${c.id}/questions`} className="underline">Edit these questions<span className="sr-only"> for {c.title}</span></Link> · <Link href={`/admin/academy/courses/${c.id}`} className="underline">Examination settings</Link></p>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="submit" className="btn btn-primary">Approve the ticked examinations</button>
              <button type="submit" name="all" value="1" className="btn btn-ghost">Approve all examinations</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
