import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Check, ConfirmButton, Input, TextArea } from "@/components/admin/ui";
import { addLessonAction, addModuleAction, deleteCourseAction, deleteModuleAction, saveCourseAction, saveModuleAction } from "../../../../academy-actions";

export const metadata = { title: "Edit course" };

export default async function CourseEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ blocked?: string }> }) {
  const me = await requireStaff();
  const { id } = await params;
  const { blocked } = await searchParams;
  const c = await db.course.findUnique({
    where: { id },
    include: { modules: { orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" }, select: { id: true, title: true, published: true, freePreview: true, audioFile: true, body: true } }, _count: { select: { questions: true } } } }, _count: { select: { enrollments: true, questions: { where: { bank: "FINAL" } } } } },
  });
  if (!c) notFound();
  const list = (v: unknown) => (Array.isArray(v) ? (v as string[]).join("\n") : "");
  return (
    <div className="max-w-5xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">{c.title}</h1>
      <p className="mt-2 text-muted">{c.published ? "Published" : "Draft"} · {c._count.enrollments} students · <Link href={`/academy/courses/${c.slug}`} className="underline">{c.published ? "View" : "Preview"} the course page</Link> · <Link href={`/admin/academy/courses/${c.id}/questions`} className="underline">Quiz and examination questions</Link></p>
      {blocked && <p role="alert" className="mt-4 border-2 border-danger p-3">This course has students, payments or certificates, so it cannot be deleted. Archive it instead.</p>}

      <section aria-labelledby="settings" className="mt-10">
        <h2 id="settings" className="text-2xl">Course details</h2>
        <div className="mt-4">
          <ActionForm action={saveCourseAction} submit="Save course" labels={{ title: "Title", slug: "Web address", price: "Price", summary: "Summary", examEnabled: "Final examination" }}>
            <input type="hidden" name="id" value={c.id} />
            <Input f={{ name: "title", label: "Title", defaultValue: c.title, required: true }} />
            <Input f={{ name: "slug", label: "Web address name", hint: `The page will be /academy/courses/${c.slug}`, defaultValue: c.slug }} />
            <Input f={{ name: "summary", label: "Summary (one or two sentences)", defaultValue: c.summary }} />
            <TextArea f={{ name: "description", label: "Description (Markdown)", defaultValue: c.description }} rows={8} />
            <div className="grid gap-5 md:grid-cols-2">
              <Input f={{ name: "price", label: "Price in cedis (0 for free)", defaultValue: String(c.pricePesewas / 100), inputMode: "numeric" }} />
              <Input f={{ name: "level", label: "Level", defaultValue: c.level }} />
              <Input f={{ name: "programme", label: "Programme", defaultValue: c.programme }} />
              <Input f={{ name: "programmeOrder", label: "Order in the programme", defaultValue: String(c.programmeOrder), inputMode: "numeric" }} />
              <Input f={{ name: "category", label: "Category", defaultValue: c.category }} />
              <Input f={{ name: "durationLabel", label: "Study time label (optional)", hint: "For example: About 8 hours", defaultValue: c.durationLabel }} />
              <Input f={{ name: "instructorName", label: "Instructor", hint: "Shown on the course page. Leave empty for Tech Vision GH.", defaultValue: c.instructorName }} />
            </div>
            <TextArea f={{ name: "audience", label: "Who it is for", defaultValue: c.audience }} rows={2} />
            <TextArea f={{ name: "prerequisites", label: "Before you start", defaultValue: c.prerequisites }} rows={2} />
            <TextArea f={{ name: "objectives", label: "What you will learn (one per line)", defaultValue: list(c.objectives) }} rows={4} />
            <TextArea f={{ name: "outcomes", label: "By the end you will be able to (one per line)", defaultValue: list(c.outcomes) }} rows={4} />
            <fieldset className="grid gap-3 border border-line p-4">
              <legend className="px-1 font-semibold">Options</legend>
              <Check name="aidAvailable" label="Students can apply for financial aid" defaultChecked={c.aidAvailable} />
              <Check name="sequential" label="Lessons must be done in order" defaultChecked={c.sequential} />
              <Check name="requireQuizzes" label="Module quizzes must be passed for the certificate" defaultChecked={c.requireQuizzes} />
              <Check name="published" label="Published (visible to everyone)" defaultChecked={c.published} />
              <Check name="archived" label="Archived (hidden from the catalogue; enrolled students keep access)" defaultChecked={c.archived} />
            </fieldset>
            <fieldset className="grid gap-4 border border-line p-4">
              <legend className="px-1 font-semibold">Final examination ({c._count.questions} questions in the bank)</legend>
              <div id="f-examEnabled"><Check name="examEnabled" label="Students must pass a final examination for the certificate" defaultChecked={c.examEnabled} /></div>
              <div className="grid gap-5 md:grid-cols-3">
                <Input f={{ name: "examQuestions", label: "Questions per attempt", defaultValue: String(c.examQuestions), inputMode: "numeric" }} />
                <Input f={{ name: "examMinutes", label: "Time limit (minutes)", defaultValue: String(c.examMinutes), inputMode: "numeric" }} />
                <Input f={{ name: "examPassMark", label: "Pass mark (%)", defaultValue: String(c.examPassMark), inputMode: "numeric" }} />
                <Input f={{ name: "examAttempts", label: "Attempts allowed", defaultValue: String(c.examAttempts), inputMode: "numeric" }} />
                <Input f={{ name: "examRetakeHours", label: "Hours between attempts", defaultValue: String(c.examRetakeHours), inputMode: "numeric" }} />
                <div className="field">
                  <label htmlFor="f-examSecurity">Exam Guard</label>
                  <select id="f-examSecurity" name="examSecurity" defaultValue={String(c.examSecurity)} className="input">
                    <option value="1">Level 1: timer and attempt limits only</option>
                    <option value="2">Level 2: also note leaving the page, second windows and pasting</option>
                  </select>
                </div>
              </div>
            </fieldset>
            <Input f={{ name: "seoTitle", label: "Search engine title (optional)", defaultValue: c.seoTitle }} />
            <Input f={{ name: "seoDescription", label: "Search engine description (optional)", defaultValue: c.seoDescription }} />
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="mods" className="mt-14">
        <h2 id="mods" className="text-2xl">Modules and lessons</h2>
        <ol className="mt-4 grid gap-6">
          {c.modules.map((m, i) => (
            <li key={m.id} className="card p-5">
              <h3 className="text-xl">Module {i + 1}: {m.title} <span className="text-base font-normal text-muted">({m.lessons.length} lessons, {m._count.questions} quiz questions)</span></h3>
              <ol className="mt-3 list-decimal pl-6">
                {m.lessons.map((l) => <li key={l.id}><Link href={`/admin/academy/lessons/${l.id}`} className="underline">{l.title}</Link>{!l.published ? " (hidden)" : ""}{l.freePreview ? " (free preview)" : ""}{l.audioFile ? " (audio)" : ""}{!l.body ? " (empty)" : ""}</li>)}
              </ol>
              <details className="mt-4">
                <summary className="cursor-pointer font-semibold">Edit module {i + 1} or add a lesson</summary>
                <div className="mt-4 grid gap-6 md:grid-cols-2">
                  <ActionForm action={saveModuleAction} submit="Save module" idPrefix={`m${i}-`}>
                    <input type="hidden" name="id" value={m.id} />
                    <Input f={{ name: "title", label: "Module title", defaultValue: m.title }} />
                    <TextArea f={{ name: "summary", label: "Summary", defaultValue: m.summary }} rows={3} />
                    <Input f={{ name: "quizPassMark", label: "Quiz pass mark (%)", defaultValue: String(m.quizPassMark), inputMode: "numeric" }} />
                    <Input f={{ name: "position", label: "Position", defaultValue: String(m.position), inputMode: "numeric" }} />
                  </ActionForm>
                  <div>
                    <ActionForm action={addLessonAction} submit="Add lesson" idPrefix={`l${i}-`}>
                      <input type="hidden" name="moduleId" value={m.id} />
                      <Input f={{ name: "title", label: "New lesson title" }} />
                    </ActionForm>
                    {me.user.role === "ADMIN" && (
                      <form action={deleteModuleAction.bind(null, m.id)} className="mt-6"><ConfirmButton label="Delete this module" className="text-danger underline" confirmText={`Delete module "${m.title}" with its ${m.lessons.length} lessons and quiz? Student progress on these lessons is lost.`} /></form>
                    )}
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ol>
        <div className="mt-6 max-w-xl">
          <ActionForm action={addModuleAction} submit="Add module" idPrefix="nm-">
            <input type="hidden" name="courseId" value={c.id} />
            <Input f={{ name: "title", label: "New module title" }} />
          </ActionForm>
        </div>
      </section>
      {me.user.role === "ADMIN" && (
        <form action={deleteCourseAction.bind(null, c.id)} className="mt-14 border-t border-line pt-6">
          <ConfirmButton label="Delete this course" className="text-danger underline" confirmText={`Delete "${c.title}" with all its modules, lessons and questions? This cannot be undone.`} />
        </form>
      )}
    </div>
  );
}
