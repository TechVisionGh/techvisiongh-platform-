import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "Newsletter subscribers" };

export default async function SubscribersPage() {
  const rows = await db.subscriber.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="text-4xl">Newsletter subscribers</h1>
      <p className="mt-3 text-muted">{rows.length} subscribers. Use these addresses only for the updates people signed up for, and include an unsubscribe option in every email.</p>
      <p className="mt-4"><a href="/api/admin/export?what=subscribers" className="btn btn-ghost">Download as CSV</a></p>
      <table className="table mt-6">
        <caption className="sr-only">Subscribers</caption>
        <thead><tr><th scope="col">Email</th><th scope="col">Subscribed</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.email}</td><td>{formatDate(r.createdAt)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
