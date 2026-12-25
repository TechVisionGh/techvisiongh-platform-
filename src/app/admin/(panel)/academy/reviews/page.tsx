import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { ActionForm, Input, TextArea } from "@/components/admin/ui";
import { reviewAttemptAction, revokeCertificateAction } from "../../../academy-actions";

export const metadata = { title: "Examination reviews and certificates" };

const LABEL: Record<string, string> = { hidden: "Left the examination page", blur: "Moved to another window", "fullscreen-exit": "Left full screen", paste: "Pasted text", "second-window": "Opened the examination in a second window", reconnect: "Reconnected" };

export default async function Reviews({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const me = await requireStaff();
  const { done } = await searchParams;
  const [held, certs] = await Promise.all([
    db.examAttempt.findMany({ where: { status: "REVIEW" }, include: { user: { select: { name: true, email: true } }, course: { select: { title: true, examPassMark: true } }, incidents: { orderBy: { createdAt: "asc" } } }, orderBy: { submittedAt: "asc" } }),
    db.certificate.findMany({ orderBy: { issuedAt: "desc" }, take: 50 }),
  ]);
  return (
    <div className="max-w-5xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">Examination reviews and certificates</h1>
      <p className="mt-2 max-w-3xl text-muted">Attempts held by Exam Guard wait here. An Exam Guard note is not evidence of misconduct on its own: screen readers, notifications, power cuts and slow connections all cause them. Release the result unless you have other reasons, and explain any cancellation to the student.</p>
      {done && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">{done === "void" ? "Attempt cancelled and the student emailed." : "Result released and the student emailed."}</p>}
      <h2 className="mt-8 text-2xl">Waiting for review ({held.length})</h2>
      {held.length === 0 && <p className="mt-3">Nothing waiting.</p>}
      <ol className="mt-4 grid gap-6">
        {held.map((a, i) => (
          <li key={a.id} className="card p-5">
            <h3 className="text-xl">{a.user.name}: {a.course.title}</h3>
            <p className="text-sm text-muted">{a.user.email} · submitted {a.submittedAt ? formatDate(a.submittedAt) : ""} · score {a.percent}% (pass mark {a.course.examPassMark}%)</p>
            <h4 className="mt-3 font-semibold">Exam Guard notes ({a.incidents.length})</h4>
            <ol className="mt-1 list-decimal pl-6">{a.incidents.map((x) => <li key={x.id}>{x.createdAt.toLocaleTimeString("en-GB")}: {LABEL[x.type] ?? x.type}{x.durationMs ? `, ${Math.round(x.durationMs / 1000)} seconds` : ""}</li>)}</ol>
            <div className="mt-4">
              <ActionForm action={reviewAttemptAction} submit="Send decision" idPrefix={`r${i}-`} labels={{ note: "Note" }}>
                <input type="hidden" name="id" value={a.id} />
                <fieldset className="field">
                  <legend className="font-semibold">Decision</legend>
                  <label className="mt-2 flex items-center gap-3"><input type="radio" name="decision" value="release" defaultChecked className="h-5 w-5" /> Release the result{a.passed ? " and issue the certificate" : ""}</label>
                  <label className="mt-2 flex items-center gap-3"><input type="radio" name="decision" value="void" className="h-5 w-5" /> Cancel the attempt (does not use up an attempt)</label>
                </fieldset>
                <TextArea f={{ name: "note", label: "Note to the student (required to cancel)" }} rows={2} />
              </ActionForm>
            </div>
          </li>
        ))}
      </ol>
      <section aria-labelledby="certs" className="mt-14">
        <h2 id="certs" className="text-2xl">Recent certificates</h2>
        <table className="table mt-4">
          <caption className="sr-only">Certificates, newest first</caption>
          <thead><tr><th scope="col">Number</th><th scope="col">Name</th><th scope="col">Course</th><th scope="col">Issued</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {certs.length === 0 && <tr><td colSpan={5}>No certificates yet.</td></tr>}
            {certs.map((c) => <tr key={c.id}><td><Link href={`/academy/certificates/${c.code}`} className="font-mono underline">{c.code}</Link></td><td>{c.recipientName}</td><td>{c.courseTitle}</td><td>{formatDate(c.issuedAt)}</td><td>{c.status === "VALID" ? "Valid" : `Revoked: ${c.statusReason}`}</td></tr>)}
          </tbody>
        </table>
      </section>
      {me.user.role === "ADMIN" && (
        <section aria-labelledby="revoke" className="mt-12 max-w-xl">
          <h2 id="revoke" className="text-2xl">Revoke or restore a certificate</h2>
          <div className="mt-4">
            <ActionForm action={revokeCertificateAction} submit="Revoke certificate" labels={{ reason: "Reason" }}>
              <Input f={{ name: "code", label: "Certificate number" }} />
              <Input f={{ name: "reason", label: "Reason (shown on the verification page)" }} />
            </ActionForm>
          </div>
          <div className="mt-8">
            <ActionForm action={revokeCertificateAction} submit="Restore certificate" idPrefix="rs-">
              <input type="hidden" name="restore" value="1" />
              <Input f={{ name: "code", label: "Certificate number to make valid again" }} />
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}
