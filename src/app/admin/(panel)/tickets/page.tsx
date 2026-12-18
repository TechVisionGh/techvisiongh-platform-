import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "Support requests" };

export default async function TicketsPage() {
  const rows = await db.ticket.findMany({ orderBy: [{ status: "asc" }, { updatedAt: "desc" }], include: { clientUser: { select: { name: true } } }, take: 300 });
  return (
    <div>
      <h1 className="text-4xl">Support and maintenance requests</h1>
      <div className="scroll-region mt-6" role="region" aria-labelledby="tk-cap" tabIndex={0}>
        <table className="table">
          <caption id="tk-cap" className="sr-only">Requests from clients</caption>
          <thead><tr><th scope="col">Request</th><th scope="col">Client</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Updated</th></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <th scope="row" className="!font-sans !text-base !normal-case !tracking-normal !text-ink"><Link href={`/admin/tickets/${t.id}`} className="underline">{t.subject}</Link><span className="block text-sm text-muted">{t.reference}</span></th>
                <td>{t.clientUser.name}</td><td>{t.kind}</td><td>{t.status}</td><td>{formatDate(t.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-4">No requests.</p>}
      </div>
    </div>
  );
}
