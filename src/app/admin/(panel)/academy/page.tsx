import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatGhs } from "@/lib/academy/money";
import { academyGateway } from "@/lib/academy/payments";
import { assistantOn, dailyLimit } from "@/lib/academy/assistant";
import { ActionForm, Input } from "@/components/admin/ui";
import { bulkPublishAction, newCourseAction } from "../../academy-actions";

export const metadata = { title: "Academy" };

export default async function AcademyAdmin({ searchParams }: { searchParams: Promise<{ imported?: string; bulk?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const [courses, aid, reviews, learners, asked, aiLessons, aiExams] = await Promise.all([
    db.course.findMany({ orderBy: [{ programme: "asc" }, { programmeOrder: "asc" }, { position: "asc" }], include: { _count: { select: { modules: true, enrollments: true, questions: true } }, modules: { select: { _count: { select: { lessons: true } } } } } }),
    db.aidApplication.count({ where: { status: "PENDING" } }),
    db.examAttempt.count({ where: { status: "REVIEW" } }),
    db.user.count({ where: { role: "LEARNER" } }),
    db.aiUsage.count({ where: { createdAt: { gte: since } } }),
    db.courseLesson.count({ where: { aiDraft: true } }),
    db.course.count({ where: { examDraft: true } }),
  ]);
  const gateway = academyGateway();
  return (
    <div>
      <h1 className="text-4xl">Academy</h1>
      <p className="mt-2 max-w-3xl text-muted">Courses at /academy. Drafts are visible only to staff. Imported courses always start as drafts.</p>
      {sp.imported && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">Import saved: {sp.imported} {sp.imported === "1" ? "course" : "courses"}, as drafts. Review each one, then publish.</p>}
      {sp.bulk && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">Courses {sp.bulk}. Courses without a summary or lessons were left as drafts.</p>}
      <ul className="mt-6 flex flex-wrap gap-4">
        <li><Link href="/admin/academy/import" className="btn btn-primary">Import courses</Link></li>
        {aiLessons + aiExams > 0 && <li><Link href="/admin/academy/review" className="btn btn-primary">Review AI-written content ({aiLessons} lessons, {aiExams} examinations)</Link></li>}
        <li><Link href="/admin/academy/aid" className="btn btn-ghost">Financial aid{aid ? ` (${aid} waiting)` : ""}</Link></li>
        <li><Link href="/admin/academy/reviews" className="btn btn-ghost">Examination reviews and certificates{reviews ? ` (${reviews} waiting)` : ""}</Link></li>
        <li><Link href="/admin/academy/learners" className="btn btn-ghost">Students and payments ({learners})</Link></li>
        <li><Link href="/academy" className="underline">View the Academy</Link></li>
      </ul>
      <p className={`mt-6 max-w-3xl border-2 p-3 ${gateway ? "border-ok" : "border-warn"}`}>
        {gateway === "test" ? "Payments: test mode (this is not the live site)." : gateway ? `Payments: on, through ${gateway === "bridge" ? "TheBridge" : "Paystack"}.` : "Payments: off. Students can apply for financial aid, and you can give access under Students. To take payments, add TheBridge (BRIDGE_ settings) or ACADEMY_PAYSTACK_SECRET_KEY to the hosting environment."}
      </p>
      <p className={`mt-3 max-w-3xl border-2 p-3 ${assistantOn() ? "border-ok" : "border-warn"}`}>
        {assistantOn() ? `Tech Vision Assistant (in progress): on, using Google Gemini. Enrolled students can ask ${dailyLimit()} questions a day about the lesson they are reading. ${asked} asked today.` : "Tech Vision Assistant (in progress): off. To switch it on, add GEMINI_API_KEY (from Google AI Studio) to the hosting environment. Optional: GEMINI_MODEL (default gemini-3.5-flash-lite) and ACADEMY_AI_DAILY, the daily limit per student (default 30)."}
      </p>
      <form action={bulkPublishAction} className="mt-8">
        <table className="table">
          <caption className="sr-only">Courses</caption>
          <thead><tr><th scope="col"><span className="sr-only">Select</span></th><th scope="col">Course</th><th scope="col">Status</th><th scope="col">Price</th><th scope="col">Content</th><th scope="col">Students</th></tr></thead>
          <tbody>
            {courses.length === 0 && <tr><td colSpan={6}>No courses yet. Import a package or create one below.</td></tr>}
            {courses.map((c) => (
              <tr key={c.id}>
                <td><input type="checkbox" name="ids" value={c.id} aria-label={`Select ${c.title}`} className="h-5 w-5" /></td>
                <td><Link href={`/admin/academy/courses/${c.id}`} className="underline">{c.title}</Link>{c.programme && <span className="block text-sm text-muted">{c.programme}{c.programmeOrder ? `, course ${c.programmeOrder}` : ""}</span>}</td>
                <td>{c.archived ? "Archived" : c.published ? "Published" : "Draft"}</td>
                <td>{formatGhs(c.pricePesewas)}</td>
                <td>{c._count.modules} modules, {c.modules.reduce((n, m) => n + m._count.lessons, 0)} lessons, {c._count.questions} questions</td>
                <td>{c._count.enrollments}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {courses.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn btn-ghost" name="do" value="publish" type="submit">Publish selected</button>
            <button className="btn btn-ghost" name="do" value="unpublish" type="submit">Unpublish selected</button>
          </div>
        )}
      </form>
      <section aria-labelledby="new" className="mt-12 max-w-xl">
        <h2 id="new" className="text-2xl">Create a course by hand</h2>
        <div className="mt-4"><ActionForm action={newCourseAction} submit="Create draft course" labels={{ title: "Title" }}><Input f={{ name: "title", label: "Course title", required: true }} /></ActionForm></div>
      </section>
    </div>
  );
}
