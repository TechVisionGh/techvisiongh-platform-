import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatBytes, formatDate } from "@/lib/content";
import { getSettings } from "@/lib/site";
import { updateEnquiry } from "../../../actions";
import { EnquiryEditor } from "@/components/admin/EnquiryEditor";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await db.enquiry.findUnique({ where: { id }, include: { clientUser: true } });
  if (!e) notFound();
  const settings = await getSettings();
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
                milestones: ms.map((m) => `${m.title} | ${m.status}`).join("\n"), clientEmail: e.clientUser?.email ?? "",
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
