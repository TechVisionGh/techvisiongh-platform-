import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { formatGhs } from "@/lib/academy/money";
import { ActionForm, Input, TextArea } from "@/components/admin/ui";
import { decideAidAction } from "../../../academy-actions";

export const metadata = { title: "Financial aid" };

export default async function AidAdmin({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  await requireStaff();
  const { done } = await searchParams;
  const [pending, decided] = await Promise.all([
    db.aidApplication.findMany({ where: { status: "PENDING" }, include: { user: { select: { name: true, email: true } }, course: { select: { title: true, pricePesewas: true } } }, orderBy: { createdAt: "asc" } }),
    db.aidApplication.findMany({ where: { status: { not: "PENDING" } }, include: { user: { select: { name: true } }, course: { select: { title: true } } }, orderBy: { decidedAt: "desc" }, take: 50 }),
  ]);
  return (
    <div className="max-w-4xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">Financial aid</h1>
      <p className="mt-2 text-muted">Applications are private. The student is emailed your decision. Approving with a price of 0 enrols them at once.</p>
      {done && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">{done.slice(0, 200)}</p>}
      <h2 className="mt-8 text-2xl">Waiting ({pending.length})</h2>
      {pending.length === 0 && <p className="mt-3">Nothing waiting.</p>}
      <ol className="mt-4 grid gap-6">
        {pending.map((a, i) => (
          <li key={a.id} className="card p-5">
            <h3 className="text-xl">{a.user.name}: {a.course.title}</h3>
            <p className="text-sm text-muted">{a.user.email} · applied {formatDate(a.createdAt)} · course price {formatGhs(a.course.pricePesewas)} · can pay {formatGhs(a.canPayPesewas)}</p>
            <p className="mt-3 whitespace-pre-line">{a.reason}</p>
            <div className="mt-4">
              <ActionForm action={decideAidAction} submit="Send decision" idPrefix={`a${i}-`} labels={{ price: "Price" }}>
                <input type="hidden" name="id" value={a.id} />
                <fieldset className="field">
                  <legend className="font-semibold">Decision</legend>
                  <label className="mt-2 flex items-center gap-3"><input type="radio" name="decision" value="approve" defaultChecked className="h-5 w-5" /> Approve</label>
                  <label className="mt-2 flex items-center gap-3"><input type="radio" name="decision" value="decline" className="h-5 w-5" /> Decline</label>
                </fieldset>
                <Input f={{ name: "price", label: "Price the student pays if approved, in cedis", defaultValue: String(a.canPayPesewas / 100), inputMode: "numeric" }} />
                <TextArea f={{ name: "note", label: "Note to the student (optional)" }} rows={2} />
              </ActionForm>
            </div>
          </li>
        ))}
      </ol>
      {decided.length > 0 && (
        <section aria-labelledby="done" className="mt-12">
          <h2 id="done" className="text-2xl">Decided</h2>
          <ul className="mt-3 grid gap-1">{decided.map((a) => <li key={a.id}>{a.user.name}, {a.course.title}: {a.status === "APPROVED" ? `approved at ${formatGhs(a.approvedPesewas ?? 0)}` : "declined"}{a.decidedAt ? `, ${formatDate(a.decidedAt)}` : ""}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
