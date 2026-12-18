import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "My projects" };

export default async function PortalHome() {
  const s = await requireClient();
  // Only records linked to this account are ever loaded.
  const [rows, tickets] = await Promise.all([
    db.enquiry.findMany({ where: { clientUserId: s.userId }, orderBy: { createdAt: "desc" }, include: { invoices: { select: { id: true } } } }),
    db.ticket.findMany({ where: { clientUserId: s.userId }, orderBy: { updatedAt: "desc" }, take: 20 }),
  ]);
  return (
    <div>
      <h1 className="text-3xl md:text-4xl">Welcome, {s.user.name}</h1>
      <section aria-labelledby="projects" className="mt-8">
        <h2 id="projects" className="text-2xl">My projects</h2>
        {rows.length === 0 ? (
          <p className="mt-3">No projects are linked to your account yet. If you expected to see one, reply to our last email and we will link it.</p>
        ) : (
          <ul className="mt-4 border-t border-line">
            {rows.map((e) => (
              <li key={e.id} className="border-b border-line py-5">
                <h3 className="text-xl"><Link href={`/portal/${e.reference}`}>{e.projectType}{e.businessName ? ` for ${e.businessName}` : ""}</Link></h3>
                <p className="text-muted">Reference {e.reference} · received {formatDate(e.createdAt)} · status: {e.status.replace("_", " ").toLowerCase()} · {e.invoices.length} invoice(s)</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="support" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="support" className="text-2xl">Support and maintenance requests</h2>
          <Link href="/portal/support/new" className="btn btn-primary">New request</Link>
        </div>
        {tickets.length === 0 ? <p className="mt-3 text-muted">No requests yet.</p> : (
          <ul className="mt-4 border-t border-line">
            {tickets.map((t) => (
              <li key={t.id} className="border-b border-line py-4">
                <Link href={`/portal/support/${t.reference}`} className="font-semibold">{t.subject}</Link>
                <p className="text-sm text-muted">{t.reference} · {t.kind} · {t.status} · updated {formatDate(t.updatedAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
