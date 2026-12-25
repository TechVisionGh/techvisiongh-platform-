import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { packageCounts } from "@/lib/academy/importer";
import { loadImport } from "@/lib/academy/imports";
import { ActionForm, Input } from "@/components/admin/ui";
import { commitImportAction } from "../../../../academy-actions";

export const metadata = { title: "Import preview" };

export default async function ImportPreview({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const rec = await db.courseImport.findUnique({ where: { id } });
  if (!rec) notFound();
  const pkg = await loadImport(id);
  const done = JSON.parse(rec.summary).status === "done";
  if (!pkg) return <div><h1 className="text-4xl">Import preview</h1><p className="mt-4">{done ? "This import has been saved." : "This preview has expired. Upload the file again."} <Link href="/admin/academy" className="underline">Back to the Academy</Link></p></div>;
  const c = packageCounts(pkg);
  const existing = new Set((await db.course.findMany({ where: { externalId: { in: pkg.courses.map((x) => x.id) } }, select: { externalId: true } })).map((x) => x.externalId));
  const errors = pkg.issues.filter((i) => i.level === "error");
  const warnings = pkg.issues.filter((i) => i.level === "warning");
  return (
    <div className="max-w-5xl">
      <p><Link href="/admin/academy/import" className="underline">Course Import Studio</Link></p>
      <h1 className="mt-4 text-4xl">Preview: {rec.fileName}</h1>
      <p className="mt-3 text-lg">{c.courses} courses, {c.modules} modules, {c.lessons} lessons, {c.quizQuestions} quiz questions and {c.examQuestions} examination questions. {c.errors} errors, {c.warnings} warnings.</p>
      {errors.length > 0 && (
        <section aria-labelledby="errs" className="mt-6 border-2 border-danger p-4">
          <h2 id="errs" className="text-2xl text-danger">Errors to fix before saving</h2>
          <ul className="mt-2 list-disc pl-6">{errors.slice(0, 200).map((e, i) => <li key={i}><strong>{e.where}:</strong> {e.message}</li>)}</ul>
        </section>
      )}
      {warnings.length > 0 && (
        <details className="mt-6 border border-line p-4">
          <summary className="cursor-pointer text-lg font-semibold">Warnings ({warnings.length}): these do not stop the import</summary>
          <ul className="mt-2 list-disc pl-6">{warnings.slice(0, 300).map((e, i) => <li key={i}><strong>{e.where}:</strong> {e.message}</li>)}</ul>
        </details>
      )}
      <table className="table mt-8">
        <caption className="sr-only">Courses in this package</caption>
        <thead><tr><th scope="col">Course</th><th scope="col">Modules</th><th scope="col">Lessons</th><th scope="col">Questions</th><th scope="col">Will</th></tr></thead>
        <tbody>
          {pkg.courses.map((x) => (
            <tr key={x.id}>
              <td>{x.title}<span className="block text-sm text-muted">{x.summary.slice(0, 140)}</span></td>
              <td>{x.modules.length}</td>
              <td>{x.modules.reduce((n, m) => n + m.lessons.length, 0)}</td>
              <td>{x.modules.reduce((n, m) => n + m.quiz.length, 0) + (x.exam?.questions.length ?? 0)}</td>
              <td>{existing.has(x.id) ? "Update the existing course" : "Create a draft"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {pkg.courses[0]?.modules[0]?.lessons[0] && (
        <details className="mt-6 border border-line p-4">
          <summary className="cursor-pointer font-semibold">Sample lesson: {pkg.courses[0].modules[0].lessons[0].title}</summary>
          <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap text-sm">{pkg.courses[0].modules[0].lessons[0].content.slice(0, 4000)}</pre>
        </details>
      )}
      {!done && errors.length === 0 && (
        <section aria-labelledby="save" className="mt-10 max-w-xl">
          <h2 id="save" className="text-2xl">Save as drafts</h2>
          <div className="mt-4">
            <ActionForm action={commitImportAction} submit={`Save ${c.courses} ${c.courses === 1 ? "course" : "courses"} as drafts`} labels={{ price: "Price" }}>
              <input type="hidden" name="id" value={rec.id} />
              <Input f={{ name: "price", label: "Price for new courses, in cedis", hint: "Used for new courses that have no price in the file. Existing courses keep their price.", defaultValue: "60", inputMode: "numeric" }} />
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}
