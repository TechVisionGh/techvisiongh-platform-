import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, ConfirmButton, Input, TextArea } from "@/components/admin/ui";
import { addQuestionAction, deleteQuestionAction } from "../../../../../academy-actions";

export const metadata = { title: "Questions" };

export default async function Questions({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const c = await db.course.findUnique({ where: { id }, include: { modules: { orderBy: { position: "asc" }, select: { id: true, title: true } }, questions: { orderBy: [{ bank: "asc" }, { position: "asc" }] } } });
  if (!c) notFound();
  const modTitle = new Map(c.modules.map((m) => [m.id, m.title]));
  const opts = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  const corr = (v: unknown) => (Array.isArray(v) ? v.map(Number) : []);
  const groups = [{ key: "FINAL", title: "Final examination bank" }, ...c.modules.map((m) => ({ key: m.id, title: `Quiz: ${m.title}` }))];
  return (
    <div className="max-w-5xl">
      <p><Link href={`/admin/academy/courses/${c.id}`} className="underline">{c.title}</Link></p>
      <h1 className="mt-4 text-4xl">Quiz and examination questions</h1>
      <p className="mt-2 text-muted">Correct answers are shown here to staff only. Students never receive them; marking happens on the server. To add many questions at once, put them in an Academy JSON file and import it.</p>
      {groups.map((g) => {
        const qs = c.questions.filter((q) => (g.key === "FINAL" ? q.bank === "FINAL" : q.bank === "QUIZ" && q.moduleId === g.key));
        if (!qs.length) return null;
        return (
          <section key={g.key} aria-label={g.title} className="mt-10">
            <h2 className="text-2xl">{g.title} ({qs.length})</h2>
            <ol className="mt-3 grid gap-3">
              {qs.map((q) => (
                <li key={q.id} className="card p-4">
                  <p className="font-semibold">{q.prompt} <span className="font-normal text-muted">({q.type}, {q.marks} {q.marks === 1 ? "mark" : "marks"})</span></p>
                  <ol className="mt-2 list-decimal pl-6">{opts(q.options).map((o, i) => <li key={i}>{o}{corr(q.correct).includes(i) ? " (correct)" : ""}</li>)}</ol>
                  {q.explanation && <p className="mt-2 text-muted">Explanation: {q.explanation}</p>}
                  <form action={deleteQuestionAction.bind(null, q.id)} className="mt-2"><ConfirmButton label="Delete" className="text-danger underline" confirmText="Delete this question?" /></form>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <section aria-labelledby="add" className="mt-12 max-w-2xl">
        <h2 id="add" className="text-2xl">Add a question</h2>
        <div className="mt-4">
          <ActionForm action={addQuestionAction} submit="Add question" labels={{ prompt: "Question", options: "Options", correct: "Correct", moduleId: "Module" }}>
            <input type="hidden" name="courseId" value={c.id} />
            <div className="field">
              <label htmlFor="f-bank">Where it goes</label>
              <select id="f-bank" name="bank" className="input" defaultValue="QUIZ"><option value="QUIZ">A module quiz</option><option value="FINAL">The final examination bank</option></select>
            </div>
            <div className="field">
              <label htmlFor="f-moduleId">Module (for quiz questions)</label>
              <select id="f-moduleId" name="moduleId" className="input">{c.modules.map((m) => <option key={m.id} value={m.id}>{modTitle.get(m.id)}</option>)}</select>
            </div>
            <div className="field">
              <label htmlFor="f-type">Type</label>
              <select id="f-type" name="type" className="input" defaultValue="single"><option value="single">One correct answer</option><option value="multiple">More than one correct answer</option><option value="truefalse">True or false</option></select>
            </div>
            <TextArea f={{ name: "prompt", label: "Question" }} rows={3} />
            <TextArea f={{ name: "options", label: "Answer options, one per line", hint: "Not needed for true or false." }} rows={5} />
            <Input f={{ name: "correct", label: "Correct option numbers", hint: "For example 2. For more than one: 1, 3. For true or false: 1 is True, 2 is False." }} />
            <TextArea f={{ name: "explanation", label: "Explanation (optional, for staff and future feedback)" }} rows={2} />
            <Input f={{ name: "marks", label: "Marks", defaultValue: "1", inputMode: "numeric" }} />
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
