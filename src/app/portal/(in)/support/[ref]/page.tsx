import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { replyTicket } from "../../../actions";
import { ActionForm, TextArea } from "@/components/admin/ui";

export const metadata = { title: "Support request" };

export default async function TicketPage({ params }: { params: Promise<{ ref: string }> }) {
  const s = await requireClient();
  const { ref } = await params;
  const t = await db.ticket.findFirst({ where: { reference: ref, clientUserId: s.userId }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!t) notFound();
  return (
    <article className="max-w-3xl">
      <p><Link href="/portal" className="underline">My projects</Link></p>
      <h1 className="mt-2 text-3xl">{t.subject}</h1>
      <p className="mt-1 text-muted">{t.reference} · {t.kind} · status: {t.status}{t.enquiryRef ? ` · project ${t.enquiryRef}` : ""}</p>
      <ol className="mt-8 space-y-4">
        {t.messages.map((m) => (
          <li key={m.id} className={`rounded-xl border p-4 ${m.fromClient ? "border-line" : "border-accent"}`}>
            <p className="text-sm text-muted"><strong className="text-ink">{m.fromClient ? "You" : `${m.authorName}, Tech Vision GH`}</strong> · {formatDate(m.createdAt)}</p>
            <p className="mt-2 whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <ActionForm action={replyTicket.bind(null, t.reference)} submit="Send reply" labels={{ body: "Reply" }}>
          <TextArea f={{ name: "body", label: "Reply" }} rows={5} />
        </ActionForm>
      </div>
    </article>
  );
}
