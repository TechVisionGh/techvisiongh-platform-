import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "Project" };

const LABEL: Record<string, string> = { pending: "Not started", "in-progress": "In progress", done: "Done" };

export default async function PortalProject({ params }: { params: Promise<{ reference: string }> }) {
  const s = await requireClient();
  const { reference } = await params;
  // The owner check is part of the query, so another client's reference returns nothing.
  const e = await db.enquiry.findFirst({ where: { reference, clientUserId: s.userId } });
  if (!e) notFound();
  const ms = (Array.isArray(e.milestones) ? e.milestones : []) as { title: string; status: string }[];
  const files = (Array.isArray(e.attachments) ? e.attachments : []) as { original: string }[];
  return (
    <article>
      <p><Link href="/portal" className="underline">My projects</Link></p>
      <h1 className="mt-2 text-4xl">{e.projectType}</h1>
      <p className="mt-1 text-muted">Reference {e.reference} · received {formatDate(e.createdAt)}</p>
      <dl className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-3">
        <div className="bg-paper p-5"><dt className="text-muted">Status</dt><dd className="text-xl font-semibold">{e.status.replace("_", " ").toLowerCase()}</dd></div>
        <div className="bg-paper p-5"><dt className="text-muted">Quotation</dt><dd className="text-xl font-semibold">{e.quoteAmount ? `${e.quoteCurrency} ${e.quoteAmount}` : "Not issued yet"}</dd></div>
        <div className="bg-paper p-5"><dt className="text-muted">Target date</dt><dd className="text-xl font-semibold">{e.completionDate ? formatDate(e.completionDate) : "To be agreed"}</dd></div>
      </dl>
      {e.clientMessage && (
        <section aria-labelledby="msg" className="mt-10">
          <h2 id="msg" className="text-2xl">Latest message from Tech Vision GH</h2>
          <p className="mt-3 whitespace-pre-wrap border-l-4 border-accent pl-4 text-lg">{e.clientMessage}</p>
        </section>
      )}
      <section aria-labelledby="ms" className="mt-10">
        <h2 id="ms" className="text-2xl">Milestones</h2>
        {ms.length === 0 ? <p className="mt-2 text-muted">Milestones will appear here once the scope is agreed.</p> : (
          <ol className="mt-4 border-t border-line">
            {ms.map((m, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-3 border-b border-line py-3">
                <span>{i + 1}. {m.title}</span><span className="tag">{LABEL[m.status] ?? m.status}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="req" className="mt-10">
        <h2 id="req" className="text-2xl">Your original request</h2>
        <p className="mt-3 whitespace-pre-wrap">{e.functionality}</p>
        {files.length > 0 && <p className="mt-3 text-muted">Documents you sent: {files.map((f) => f.original).join(", ")}</p>}
      </section>
      <p className="mt-12 text-muted">Invoices and payment records are sent by email. Questions? Reply to our last email, quoting {e.reference}.</p>
    </article>
  );
}
