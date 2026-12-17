import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requireAdmin();
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { user: { select: { name: true } } } });
  return (
    <div>
      <h1 className="text-4xl">Audit log</h1>
      <p className="mt-2 text-muted">Sign-ins, changes, exports and deletions. The log cannot be edited from the dashboard.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="table">
          <caption className="sr-only">Latest 300 events</caption>
          <thead><tr><th scope="col">When (GMT)</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Item</th><th scope="col">Detail</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatDate(r.createdAt)} {r.createdAt.toISOString().slice(11, 19)}</td>
                <td>{r.user?.name ?? "Visitor"}</td>
                <td className="font-mono text-sm">{r.action}</td>
                <td>{r.entity}</td>
                <td className="break-all">{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
