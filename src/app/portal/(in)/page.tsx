import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";

export const metadata = { title: "My projects" };

export default async function PortalHome() {
  const s = await requireClient();
  // Only records linked to this account are ever loaded.
  const rows = await db.enquiry.findMany({ where: { clientUserId: s.userId }, orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="text-4xl">My projects</h1>
      {rows.length === 0 ? (
        <p className="mt-6">No projects are linked to your account yet. If you expected to see one, reply to our last email and we will link it.</p>
      ) : (
        <ul className="mt-8 border-t border-line">
          {rows.map((e) => (
            <li key={e.id} className="border-b border-line py-5">
              <h2 className="font-display text-2xl"><Link href={`/portal/${e.reference}`}>{e.projectType}{e.businessName ? ` for ${e.businessName}` : ""}</Link></h2>
              <p className="text-muted">Reference {e.reference} · received {formatDate(e.createdAt)} · status: {e.status.replace("_", " ").toLowerCase()}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
