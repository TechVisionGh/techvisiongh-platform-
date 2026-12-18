import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { formatBytes, formatDate } from "@/lib/content";
import { invoiceTotals, money, ownedEnquiry } from "@/lib/portal";
import { sendProjectMessage, uploadProjectDocument } from "../../actions";
import { ActionForm, TextArea } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { agencyLive, privatePayUrl, siteState } from "@/lib/paylock/service";

export const metadata = { title: "Project" };

const LABEL: Record<string, string> = { pending: "Not started", "in-progress": "In progress", done: "Done" };

export default async function PortalProject({ params }: { params: Promise<{ reference: string }> }) {
  const s = await requireClient();
  const { reference } = await params;
  // Ownership is part of the query: another client's reference returns nothing.
  const e = await ownedEnquiry(s.userId, reference);
  if (!e) notFound();
  const ms = (Array.isArray(e.milestones) ? e.milestones : []) as { title: string; status: string }[];
  const totals = invoiceTotals(e.invoices);
  // The instalment plan linked to this project (found through the client's own project only).
  const plan = await db.paylockSite.findFirst({ where: { enquiryId: e.id }, include: { agency: true, instalments: { orderBy: { dueAt: "asc" } } } });
  const planState = plan && agencyLive(plan.agency) ? siteState(plan) : null;

  return (
    <article>
      <p><Link href="/portal" className="underline">My projects</Link></p>
      <h1 className="mt-2 text-3xl md:text-4xl">{e.projectType}{e.businessName ? ` for ${e.businessName}` : ""}</h1>
      <p className="mt-1 text-muted">Reference {e.reference} · received {formatDate(e.createdAt)}</p>

      <nav aria-label="On this page" className="mt-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {[["status", "Status"], ["milestones", "Milestones"], ...(planState ? [["plan", "Instalment plan"]] : []), ["money", "Quotation and payments"], ["documents", "Documents"], ["messages", "Messages"], ["delivery", "Delivery"]].map(([id, t]) => (
            <li key={id}><a href={`#${id}`} className="underline">{t}</a></li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="status" className="mt-8">
        <h2 id="status" className="text-2xl">Status</h2>
        <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
          <div className="bg-surface p-5"><dt className="text-muted">Project status</dt><dd className="text-xl font-semibold">{e.status.replace("_", " ").toLowerCase()}</dd></div>
          <div className="bg-surface p-5"><dt className="text-muted">Approved quotation</dt><dd className="text-xl font-semibold">{e.quoteAmount ? money(e.quoteAmount, e.quoteCurrency) : "Not issued yet"}</dd></div>
          <div className="bg-surface p-5"><dt className="text-muted">Target date</dt><dd className="text-xl font-semibold">{e.completionDate ? formatDate(e.completionDate) : "To be agreed"}</dd></div>
        </dl>
        {e.clientMessage && <p className="mt-4 whitespace-pre-wrap border-l-4 border-accent pl-4 text-lg">{e.clientMessage}</p>}
      </section>

      <section aria-labelledby="milestones" className="mt-12">
        <h2 id="milestones" className="text-2xl">Milestones</h2>
        {ms.length === 0 ? <p className="mt-2 text-muted">Milestones appear here once the scope is agreed.</p> : (
          <ol className="mt-4 border-t border-line">
            {ms.map((m, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-3 border-b border-line py-3">
                <span>{i + 1}. {m.title}</span><span className="tag"><span className="sr-only">Status: </span>{LABEL[m.status] ?? m.status}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {plan && planState && (
        <section aria-labelledby="plan" className="mt-12">
          <h2 id="plan" className="text-2xl">Instalment plan</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div><dt className="text-sm text-muted">Due now</dt><dd className="text-xl">{money(planState.overdueAmount, plan.currency)}</dd></div>
            <div><dt className="text-sm text-muted">Remaining</dt><dd className="text-xl">{money(planState.balance, plan.currency)}</dd></div>
            <div><dt className="text-sm text-muted">Next payment</dt><dd className="text-xl">{planState.nextDue ? `${money(planState.nextDue.amount, plan.currency)} on ${formatDate(planState.nextDue.dueAt)}` : "None"}</dd></div>
          </dl>
          {planState.state !== "ok" && <p className="mt-4 font-semibold">{planState.state === "locked" ? "Your website is paused until the late payment is made. It comes back online as soon as you pay." : `A payment is late. Your website will be paused on ${planState.locksAt ? formatDate(planState.locksAt) : "soon"} unless it is paid.`}</p>}
          {planState.balance > 0 && <p className="mt-4"><a href={privatePayUrl("", plan.siteKey)} className="btn btn-primary">See the plan and pay</a></p>}
          <p className="mt-3 text-sm text-muted">Pay by Mobile Money or card. You get a reminder before each payment.</p>
        </section>
      )}

      <section aria-labelledby="money" className="mt-12">
        <h2 id="money" className="text-2xl">Quotation and payments</h2>
        {totals.length > 0 && (
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {totals.map((t) => (
              <div key={t.currency} className="contents">
                <div className="card p-4"><dt className="text-muted">Invoiced</dt><dd className="text-lg font-semibold">{money(t.billed, t.currency)}</dd></div>
                <div className="card p-4"><dt className="text-muted">Paid</dt><dd className="text-lg font-semibold">{money(t.paid, t.currency)}</dd></div>
                <div className="card p-4"><dt className="text-muted">Outstanding balance</dt><dd className="text-lg font-semibold">{money(t.balance, t.currency)}</dd></div>
              </div>
            ))}
          </dl>
        )}
        {e.invoices.length === 0 ? <p className="mt-3 text-muted">No invoices yet.</p> : (
          <div className="scroll-region mt-6" role="region" aria-labelledby="inv-caption" tabIndex={0}>
            <table className="table">
              <caption id="inv-caption" className="sr-only">Invoices and payments</caption>
              <thead><tr><th scope="col">Invoice</th><th scope="col">For</th><th scope="col">Amount</th><th scope="col">Due</th><th scope="col">Payments</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {e.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <th scope="row" className="!font-mono !text-sm !normal-case !text-ink">{inv.number}</th>
                    <td>{inv.title}</td>
                    <td>{money(inv.amount, inv.currency)}</td>
                    <td>{inv.dueAt ? formatDate(inv.dueAt) : "On receipt"}</td>
                    <td>{inv.payments.length ? inv.payments.map((p) => `${money(p.amount, inv.currency)} on ${formatDate(p.paidAt)}${p.method ? ` (${p.method})` : ""}`).join("; ") : "None yet"}</td>
                    <td>{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="documents" className="mt-12">
        <h2 id="documents" className="text-2xl">Documents</h2>
        {e.documents.length === 0 ? <p className="mt-2 text-muted">No documents yet.</p> : (
          <ul className="mt-3 space-y-2">
            {e.documents.map((d) => (
              <li key={d.id}>
                <a href={`/api/portal/document/${d.id}`} className="underline">{d.original}</a> ({formatBytes(d.size)}, {d.fromClient ? "from you" : "from Tech Vision GH"}, {formatDate(d.createdAt)})
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 max-w-xl">
          <ActionForm idPrefix="doc-" action={uploadProjectDocument.bind(null, e.reference)} submit="Upload" labels={{ files: "Files" }}>
            <div className="field">
              <label htmlFor="doc-f-files">Add documents</label>
              <span id="doc-f-files-h" className="hint">Up to 3 files: PDF, Word (.docx), PNG or JPEG, 5 MB each.</span>
              <input id="doc-f-files" name="files" type="file" multiple accept=".pdf,.docx,.png,.jpg,.jpeg" className="input py-3" aria-describedby="doc-f-files-h" />
            </div>
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="messages" className="mt-12">
        <h2 id="messages" className="text-2xl">Messages</h2>
        {e.messages.length === 0 ? <p className="mt-2 text-muted">No messages yet.</p> : (
          <ol className="mt-4 space-y-4">
            {e.messages.map((m) => (
              <li key={m.id} className={`rounded-xl border p-4 ${m.fromClient ? "border-line" : "border-accent"}`}>
                <p className="text-sm text-muted"><strong className="text-ink">{m.fromClient ? "You" : `${m.authorName}, Tech Vision GH`}</strong> · {formatDate(m.createdAt)} {m.createdAt.toISOString().slice(11, 16)} GMT</p>
                <p className="mt-2 whitespace-pre-wrap">{m.body}</p>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-6 max-w-2xl">
          <ActionForm idPrefix="msg-" action={sendProjectMessage.bind(null, e.reference)} submit="Send message" labels={{ body: "Message" }}>
            <TextArea f={{ name: "body", label: "Write a message" }} rows={5} />
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="delivery" className="mt-12">
        <h2 id="delivery" className="text-2xl">Delivery</h2>
        <p className="mt-2 whitespace-pre-wrap">{e.deliveryInfo || "Delivery details, such as links and handover notes, appear here when your project is delivered."}</p>
        <p className="mt-6"><Link href={`/portal/support/new?project=${e.reference}`} className="btn btn-ghost">Request support or maintenance</Link></p>
      </section>
    </article>
  );
}
