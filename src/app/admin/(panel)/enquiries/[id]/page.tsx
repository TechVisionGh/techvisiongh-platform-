import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatBytes, formatDate } from "@/lib/content";
import { getSettings } from "@/lib/site";
import { createInvoice, recordPayment, staffMessage, staffUpload, updateEnquiry } from "../../../actions";
import { ActionForm, Input, TextArea } from "@/components/admin/ui";
import { invoiceTotals, money } from "@/lib/portal";
import { EnquiryEditor } from "@/components/admin/EnquiryEditor";
import { EnquiryPlanForm } from "@/components/paylock/Forms";
import { STATE_WORDS } from "@/components/paylock/Views";
import { enquiryPlanAction } from "../../../paylock-actions";
import { siteState } from "@/lib/paylock/service";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await db.enquiry.findUnique({
    where: { id },
    include: {
      clientUser: true,
      invoices: { include: { payments: true }, orderBy: { issuedAt: "asc" } },
      messages: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!e) notFound();
  const settings = await getSettings();
  const plan = await db.paylockSite.findFirst({ where: { enquiryId: e.id }, include: { agency: true, instalments: { orderBy: { dueAt: "asc" } } } });
  const planState = plan ? siteState(plan) : null;
  const files = (Array.isArray(e.attachments) ? e.attachments : []) as { stored: string; original: string; size: number }[];
  const ms = (Array.isArray(e.milestones) ? e.milestones : []) as { title: string; status: string }[];
  const rows: [string, string][] = [
    ["Project type", e.projectType], ["Business", e.businessName], ["Industry", e.industry], ["Platform", e.platform],
    ["Who will use it", e.audience], ["Accessibility requirements", e.accessibilityNeeds],
    ["Budget", e.budgetAmount ? `${e.currency} ${e.budgetAmount}` : "Not given"],
    ["Preferred completion", e.completionDate ? formatDate(e.completionDate) : "Not given"],
    ["Payment preference", e.paymentPreference], ["Existing website or app", e.existingUrl],
    ["Name", e.name], ["Email", e.email], ["Phone", e.phone],
  ];
  return (
    <div>
      <p><Link href="/admin/enquiries" className="underline">Project enquiries</Link></p>
      <h1 className="mt-2 text-4xl">Enquiry {e.reference}</h1>
      <p className="mt-1 text-muted">Received {formatDate(e.createdAt)}</p>
      <div className="mt-10 grid gap-12 xl:grid-cols-2">
        <section aria-labelledby="details">
          <h2 id="details" className="text-2xl">Request</h2>
          <h3 className="mt-6 font-sans font-semibold">What it needs to do</h3>
          <p className="mt-1 whitespace-pre-wrap">{e.functionality}</p>
          <dl className="mt-6 grid gap-3">
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[12rem_1fr] gap-3 border-b border-line pb-2"><dt className="text-muted">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-4"><a href={`mailto:${e.email}?subject=${encodeURIComponent(`Your project request ${e.reference}`)}`} className="btn btn-ghost">Reply by email</a></p>
          {files.length > 0 && (
            <>
              <h3 className="mt-8 font-sans font-semibold">Supporting documents</h3>
              <ul className="mt-2 space-y-1">
                {files.map((f) => <li key={f.stored}><a href={`/api/admin/attachment/${f.stored}?name=${encodeURIComponent(f.original)}`} className="underline">{f.original}</a> ({formatBytes(f.size)})</li>)}
              </ul>
            </>
          )}
        </section>
        <section aria-labelledby="manage">
          <h2 id="manage" className="text-2xl">Manage</h2>
          <div className="mt-6">
            <EnquiryEditor
              action={updateEnquiry.bind(null, e.id)}
              currencies={settings.currencies}
              initial={{
                status: e.status, internalNotes: e.internalNotes, clientMessage: e.clientMessage,
                quoteAmount: e.quoteAmount?.toString() ?? "", quoteCurrency: e.quoteCurrency,
                milestones: ms.map((m) => `${m.title} | ${m.status}`).join("\n"), clientEmail: e.clientUser?.email ?? "", deliveryInfo: e.deliveryInfo,
              }}
            />
          </div>
        </section>
      </div>

      <section aria-labelledby="money" className="mt-14 border-t border-line pt-10">
        <h2 id="money" className="text-2xl">Invoices and payments</h2>
        {invoiceTotals(e.invoices).map((t) => (
          <p key={t.currency} className="mt-2">Invoiced {money(t.billed, t.currency)}, paid {money(t.paid, t.currency)}, outstanding <strong>{money(t.balance, t.currency)}</strong>.</p>
        ))}
        {e.invoices.length > 0 && (
          <div className="scroll-region mt-4" role="region" aria-labelledby="inv-cap" tabIndex={0}>
            <table className="table">
              <caption id="inv-cap" className="sr-only">Invoices</caption>
              <thead><tr><th scope="col">Number</th><th scope="col">For</th><th scope="col">Amount</th><th scope="col">Paid</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {e.invoices.map((inv) => (
                  <tr key={inv.id}><td className="font-mono text-sm">{inv.number}</td><td>{inv.title}</td><td>{money(inv.amount, inv.currency)}</td>
                    <td>{money(inv.payments.reduce((n, p) => n + Number(p.amount), 0), inv.currency)}</td><td>{inv.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-8 grid gap-10 xl:grid-cols-2">
          <div>
            <h3 className="font-sans text-lg font-semibold">Create an invoice</h3>
            <div className="mt-3">
              <ActionForm idPrefix="inv-" action={createInvoice.bind(null, e.id)} submit="Create invoice" labels={{ title: "For", amount: "Amount", dueAt: "Due date" }}>
                <Input f={{ name: "title", label: "What it is for", hint: "For example: Milestone 2, working preview.", required: true }} />
                <Input f={{ name: "amount", label: "Amount", inputMode: "numeric", required: true }} />
                <div className="field"><label htmlFor="inv-f-currency">Currency</label>
                  <select id="inv-f-currency" name="currency" className="input" defaultValue={e.quoteCurrency}>{settings.currencies.map((c) => <option key={c}>{c}</option>)}</select></div>
                <Input f={{ name: "dueAt", label: "Due date (optional)", type: "date" }} />
              </ActionForm>
            </div>
          </div>
          {e.invoices.length > 0 && (
            <div>
              <h3 className="font-sans text-lg font-semibold">Record a payment</h3>
              <div className="mt-3">
                <ActionForm idPrefix="pay-" action={recordPayment.bind(null, e.id)} submit="Record payment" labels={{ invoiceId: "Invoice", amount: "Amount", paidAt: "Date received" }}>
                  <div className="field"><label htmlFor="pay-f-invoiceId">Invoice</label>
                    <select id="pay-f-invoiceId" name="invoiceId" className="input">{e.invoices.map((i) => <option key={i.id} value={i.id}>{i.number}: {i.title}</option>)}</select></div>
                  <Input f={{ name: "amount", label: "Amount received", inputMode: "numeric", required: true }} />
                  <Input f={{ name: "paidAt", label: "Date received", type: "date", required: true }} />
                  <Input f={{ name: "method", label: "Method (optional)", hint: "For example MTN MoMo or bank transfer." }} />
                  <Input f={{ name: "reference", label: "Transaction reference (optional)" }} />
                </ActionForm>
              </div>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="plan" className="mt-14 border-t border-line pt-10">
        <h2 id="plan" className="text-2xl">Instalment plan (PayLock)</h2>
        {plan && planState ? (
          <div className="mt-4">
            <p><strong>{STATE_WORDS[planState.state]}</strong>. Due now {money(planState.overdueAmount, plan.currency)}, remaining {money(planState.balance, plan.currency)}.</p>
            <p className="mt-2"><Link href={`/admin/paylock/${plan.agency.slug}/${plan.siteKey}`} className="underline">Open the plan, the website code and settings</Link></p>
          </div>
        ) : (
          <div className="mt-4 max-w-xl">
            <p>{/instal/i.test(e.paymentPreference) ? "The client asked to pay in instalments. " : ""}Create a plan to send automatic reminders, let the client pay by Mobile Money or card from their portal, and pause the finished website if a payment is late. Payments go to Tech Vision GH&apos;s Bridge account.</p>
            <div className="mt-6"><EnquiryPlanForm action={enquiryPlanAction.bind(null, e.id)} total={e.quoteAmount ? String(Number(e.quoteAmount)) : ""} today={new Date().toISOString().slice(0, 10)} domain={e.existingUrl.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "")} /></div>
          </div>
        )}
      </section>

      <section aria-labelledby="msgs" className="mt-14 border-t border-line pt-10">
        <h2 id="msgs" className="text-2xl">Messages with the client</h2>
        <ol className="mt-4 space-y-3">
          {e.messages.map((m) => (
            <li key={m.id} className="rounded-xl border border-line p-4">
              <p className="text-sm text-muted"><strong className="text-ink">{m.fromClient ? `${m.authorName} (client)` : m.authorName}</strong> · {formatDate(m.createdAt)}</p>
              <p className="mt-2 whitespace-pre-wrap">{m.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-4 max-w-2xl">
          <ActionForm idPrefix="msg-" action={staffMessage.bind(null, e.id)} submit="Send to client" labels={{ body: "Message" }}>
            <TextArea f={{ name: "body", label: "Message to the client" }} rows={4} />
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="docs" className="mt-14 border-t border-line pt-10">
        <h2 id="docs" className="text-2xl">Shared documents</h2>
        <ul className="mt-3 space-y-1">
          {e.documents.map((d) => <li key={d.id}><a href={`/api/portal/document/${d.id}`} className="underline">{d.original}</a> ({formatBytes(d.size)}, {d.fromClient ? "from client" : "from us"})</li>)}
        </ul>
        <div className="mt-4 max-w-xl">
          <ActionForm idPrefix="doc-" action={staffUpload.bind(null, e.id)} submit="Share with client" labels={{ files: "Files" }}>
            <div className="field"><label htmlFor="doc-f-files">Documents for the client</label>
              <span id="doc-f-files-h" className="hint">PDF, Word (.docx), PNG or JPEG, up to 5 MB each.</span>
              <input id="doc-f-files" name="files" type="file" multiple accept=".pdf,.docx,.png,.jpg,.jpeg" className="input py-3" aria-describedby="doc-f-files-h" /></div>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
