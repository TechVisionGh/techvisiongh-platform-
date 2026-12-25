import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { ActionForm, TextArea } from "@/components/admin/ui";
import { uploadImportAction } from "../../../academy-actions";

export const metadata = { title: "Import courses" };

export default async function ImportPage() {
  await requireStaff();
  const recent = await db.courseImport.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
  return (
    <div className="max-w-3xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">Course Import Studio</h1>
      <p className="mt-3 text-muted">Upload a course, check the preview, then save. Nothing is saved or published until you confirm, and imported courses are always drafts. Importing the same package again updates the courses instead of copying them, and keeps students' progress.</p>
      <h2 className="mt-8 text-2xl">Accepted formats</h2>
      <ul className="mt-3 list-disc pl-6">
        <li><strong>Academy JSON</strong> (.json, or a .zip holding course.json): courses, modules, lessons, quizzes and a final examination. <a href="/academy-import-schema.json" className="underline">Download the JSON schema</a> and <a href="/academy-import-sample.json" className="underline">a sample course</a>. You can give both to an AI assistant and ask it to convert your material.</li>
        <li><strong>Folder package</strong> (.zip with content_manifest.json and section, module and lesson folders): each section becomes a course.</li>
        <li><strong>Markdown</strong> (.md): # course title, ## module, ### lesson.</li>
      </ul>
      <p className="mt-3 text-muted">Word, PDF and SCORM files are not imported yet.</p>
      <div className="mt-8">
        <ActionForm action={uploadImportAction} submit="Upload and preview" labels={{ file: "File" }}>
          <div className="field">
            <label htmlFor="f-file">Course file (.zip, .json or .md, up to 60 MB)</label>
            <input id="f-file" name="file" type="file" accept=".zip,.json,.md,.markdown,application/zip,application/json,text/markdown" className="input" />
          </div>
          <TextArea f={{ name: "pasted", label: "Or paste JSON or Markdown", hint: "Leave empty when you upload a file." }} rows={8} />
        </ActionForm>
      </div>
      {recent.length > 0 && (
        <section aria-labelledby="recent" className="mt-12">
          <h2 id="recent" className="text-2xl">Recent imports</h2>
          <ul className="mt-3 grid gap-1">
            {recent.map((r) => { const sm = JSON.parse(r.summary) as { status: string; counts: { courses: number } }; return <li key={r.id}>{sm.status === "done" ? r.fileName : <Link href={`/admin/academy/import/${r.id}`} className="underline">{r.fileName}</Link>}: {sm.counts.courses} courses, {sm.status === "done" ? "saved" : "not saved yet"}, {formatDate(r.createdAt)}</li>; })}
          </ul>
        </section>
      )}
    </div>
  );
}
