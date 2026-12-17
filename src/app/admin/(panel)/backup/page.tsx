import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { RESOURCES } from "@/lib/admin/resources";
import { restoreRevision } from "../../actions";
import { ConfirmButton } from "@/components/admin/ui";

export const metadata = { title: "Backups" };

export default async function BackupPage() {
  await requireAdmin();
  const deletions = await db.auditLog.findMany({ where: { action: "content.delete" }, orderBy: { createdAt: "desc" }, take: 50 });
  const restorable = await Promise.all(
    deletions.map(async (d) => {
      const res = RESOURCES.find((r) => r.model === d.entity);
      if (!res) return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stillGone = !(await (db as any)[res.model].findUnique({ where: { id: d.entityId } }));
      const rev = stillGone ? await db.revision.findFirst({ where: { entity: d.entity, entityId: d.entityId }, orderBy: { createdAt: "desc" } }) : null;
      return rev ? { d, res, rev } : null;
    }),
  );
  return (
    <div className="max-w-4xl">
      <h1 className="text-4xl">Backups</h1>
      <section aria-labelledby="db" className="mt-8">
        <h2 id="db" className="text-2xl">Database backups</h2>
        <p className="mt-2">
          Full database backups are made by the hosting provider. On Hostinger, open hPanel, then Websites, then Backups, to download or restore
          a daily backup. The procedure, including a monthly restore test, is in docs/OPERATIONS.md in the code repository.
        </p>
        <p className="mt-4"><a href="/api/admin/export?what=content" className="btn btn-ghost">Download all website content (JSON)</a></p>
        <p className="mt-2 text-sm text-muted">The export contains published and draft content and settings. It does not contain enquiries, accounts or passwords. Store it privately.</p>
      </section>
      <section aria-labelledby="deleted" className="mt-12">
        <h2 id="deleted" className="text-2xl">Deleted items</h2>
        {restorable.filter(Boolean).length === 0 ? <p className="mt-2 text-muted">No deleted items to restore.</p> : (
          <ul className="mt-4 border-t border-line">
            {restorable.filter(Boolean).map((x) => (
              <li key={x!.d.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
                <span>{x!.res.singular}: {x!.d.detail || x!.d.entityId}, deleted {formatDate(x!.d.createdAt)}</span>
                <form action={restoreRevision.bind(null, x!.res.key, x!.rev.id)}>
                  <ConfirmButton label="Restore" confirmText="Restore this item? It will come back unpublished if it was a draft." className="btn btn-ghost min-h-10 py-1" />
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
