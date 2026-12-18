import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { staffTicketReply } from "../../../actions";
import { ActionForm, TextArea } from "@/components/admin/ui";

export const metadata = { title: "Support request" };

export default async function TicketAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await db.ticket.findUnique({ where: { id }, include: { clientUser: true, messages: { orderBy: { createdAt: "asc" } } } });
  if (!t) notFound();
  return (
    <div className="max-w-3xl">
      <p><Link href="/admin/tickets" className="underline">Support requests</Link></p>
      <h1 className="mt-2 text-3xl">{t.subject}</h1>
      <p className="mt-1 text-muted">{t.reference} · {t.kind} · {t.clientUser.name} ({t.clientUser.email}){t.enquiryRef ? ` · project ${t.enquiryRef}` : ""}</p>
      <ol className="mt-6 space-y-3">
        {t.messages.map((m) => (
          <li key={m.id} className="rounded-xl border border-line p-4">
            <p className="text-sm text-muted"><strong className="text-ink">{m.authorName}{m.fromClient ? " (client)" : ""}</strong> · {formatDate(m.createdAt)}</p>
            <p className="mt-2 whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <ActionForm action={staffTicketReply.bind(null, t.id)} submit="Save" labels={{ body: "Reply" }}>
          <div className="field"><label htmlFor="f-status">Status</label>
            <select id="f-status" name="status" defaultValue={t.status} className="input">
              <option value="open">Open</option><option value="in-progress">In progress</option><option value="resolved">Resolved</option>
            </select></div>
          <TextArea f={{ name: "body", label: "Reply to the client (optional)" }} rows={5} />
        </ActionForm>
      </div>
    </div>
  );
}
