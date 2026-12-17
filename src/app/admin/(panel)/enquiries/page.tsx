import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { getSession } from "@/lib/auth";
import { purgeOldEnquiries } from "../../actions";
import { ConfirmButton } from "@/components/admin/ui";

export const metadata = { title: "Project enquiries" };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<{ status?: string; purged?: string }> }) {
  const { status, purged } = await searchParams;
  const statuses = ["NEW", "IN_REVIEW", "QUOTED", "ACCEPTED", "IN_PROGRESS", "DELIVERED", "CLOSED"];
  const filter = status && statuses.includes(status) ? status : undefined;
  const rows = await db.enquiry.findMany({ where: filter ? { status: filter as never } : {}, orderBy: { createdAt: "desc" }, take: 300 });
  const s = await getSession();
  return (
    <div>
      <h1 className="text-4xl">Project enquiries</h1>
      {purged && <p role="status" className="mt-4 border-2 border-ok p-3">{purged} old enquiries deleted under the retention policy.</p>}
      <nav aria-label="Filter by status" className="mt-6">
        <ul className="flex flex-wrap gap-2">
          <li><Link href="/admin/enquiries" className={`tag ${!filter ? "!border-ink !text-ink" : ""}`} aria-current={!filter ? "page" : undefined}>All</Link></li>
          {statuses.map((st) => (
            <li key={st}><Link href={`/admin/enquiries?status=${st}`} className={`tag ${filter === st ? "!border-ink !text-ink" : ""}`} aria-current={filter === st ? "page" : undefined}>{st.replace("_", " ").toLowerCase()}</Link></li>
          ))}
        </ul>
      </nav>
      <div className="mt-6 overflow-x-auto">
        <table className="table">
          <caption className="sr-only">Enquiries</caption>
          <thead><tr><th scope="col">Reference</th><th scope="col">Received</th><th scope="col">Name</th><th scope="col">Project</th><th scope="col">Budget</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="!font-mono !text-sm !normal-case !text-ink"><Link href={`/admin/enquiries/${e.id}`} className="underline">{e.reference}</Link></th>
                <td>{formatDate(e.createdAt)}</td>
                <td>{e.name}{e.businessName ? `, ${e.businessName}` : ""}</td>
                <td>{e.projectType}</td>
                <td>{e.budgetAmount ? `${e.currency} ${e.budgetAmount.toString()}` : "Not given"}</td>
                <td>{e.status.replace("_", " ").toLowerCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-4">No enquiries.</p>}
      </div>
      {s?.user.role === "ADMIN" && (
        <form action={purgeOldEnquiries} className="mt-12 border-t border-line pt-6">
          <h2 className="font-sans text-lg font-semibold">Retention</h2>
          <p className="mt-1 text-muted">Deletes enquiries older than 24 months that are new, in review or closed and not linked to a client account, as the privacy policy says.</p>
          <div className="mt-3"><ConfirmButton label="Delete expired enquiries" confirmText="Permanently delete enquiries older than 24 months that never became projects? This cannot be undone." /></div>
        </form>
      )}
    </div>
  );
}
