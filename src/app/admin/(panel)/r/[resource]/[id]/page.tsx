import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getResource } from "@/lib/admin/resources";
import { toInput } from "@/lib/admin/form";
import { formatDate } from "@/lib/content";
import { deleteResource, restoreRevision, saveResource } from "../../../../actions";
import { ResourceForm } from "@/components/admin/ResourceForm";
import { ConfirmButton } from "@/components/admin/ui";

type Props = { params: Promise<{ resource: string; id: string }>; searchParams: Promise<{ saved?: string; restored?: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await params;
  const res = getResource(p.resource);
  return { title: res ? `${p.id === "new" ? "Add" : "Edit"} ${res.singular}` : "Edit" };
}

export default async function ResourceEdit({ params, searchParams }: Props) {
  const { resource, id } = await params;
  const { saved, restored } = await searchParams;
  const res = getResource(resource);
  if (!res) notFound();
  const isNew = id === "new";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (db as any)[res.model];
  const record: Record<string, unknown> | null = isNew ? null : await d.findUnique({ where: { id } });
  if (!isNew && !record) notFound();

  const defaults: Record<string, unknown> = {
    published: false, permanent: true, ownership: "OWNED", status: res.model === "article" ? "DRAFT" : "IN_DEVELOPMENT", category: "WEBSITE",
    channel: "STABLE", type: "ARTICLE", country: "Ghana", author: "Tech Vision GH", researchStage: "", distribution: "standalone", directory: "",
  };
  const initial = Object.fromEntries(res.fields.map((f) => [f.name, toInput(f, record ? record[f.name] : defaults[f.name])]));

  const needsRef = res.fields.find((f) => f.type === "business" || f.type === "product");
  const refOptions = needsRef?.type === "business"
    ? (await db.business.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })).map((b) => ({ value: b.id, label: b.name }))
    : needsRef?.type === "product"
      ? (await db.product.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })).map((b) => ({ value: b.id, label: b.name }))
      : [];

  const revisions = isNew ? [] : await db.revision.findMany({ where: { entity: res.model, entityId: id }, orderBy: { createdAt: "desc" }, take: 15 });
  const session = await getSession();
  const publicPath = record && res.publicPath ? res.publicPath(record) : null;
  const title = record ? String(record[res.titleField] ?? "") : `New ${res.singular}`;

  return (
    <div className="grid gap-12 xl:grid-cols-[1fr_18rem]">
      <div className="min-w-0">
        <p><Link href={`/admin/r/${res.key}`} className="underline">{res.label}</Link></p>
        <h1 className="mt-2 text-4xl">{isNew ? `Add ${res.singular}` : `Edit: ${title}`}</h1>
        {(saved || restored) && <p role="status" className="mt-4 border-2 border-ok p-3">{restored ? "Earlier version restored." : "Saved."}</p>}
        <div className="mt-8">
          <ResourceForm
            fields={res.fields}
            initial={initial}
            refOptions={refOptions}
            action={saveResource.bind(null, res.key, isNew ? null : id)}
            submitLabel={isNew ? `Create ${res.singular}` : "Save changes"}
          />
        </div>
      </div>
      {!isNew && (
        <aside aria-label="Item tools" className="space-y-10">
          {publicPath && (
            <section>
              <h2 className="font-sans text-lg font-semibold">Preview</h2>
              <p className="mt-1 text-sm text-muted">Signed-in staff can see unpublished items.</p>
              <a href={publicPath} className="underline" target="_blank" rel="noopener">Open {publicPath}<span className="sr-only"> (new tab)</span></a>
            </section>
          )}
          <section>
            <h2 className="font-sans text-lg font-semibold">Revision history</h2>
            {revisions.length === 0 ? <p className="mt-1 text-sm text-muted">No earlier versions yet.</p> : (
              <ul className="mt-2 space-y-2">
                {revisions.map((r) => (
                  <li key={r.id}>
                    <form action={restoreRevision.bind(null, res.key, r.id)} className="flex items-center justify-between gap-2">
                      <span className="text-sm">{formatDate(r.createdAt)} {r.createdAt.toISOString().slice(11, 16)}</span>
                      <ConfirmButton label="Restore" className="underline" confirmText="Restore this earlier version? The current version will be kept in history." />
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {session?.user.role === "ADMIN" && (
            <section>
              <h2 className="font-sans text-lg font-semibold">Delete</h2>
              <p className="mt-1 text-sm text-muted">To hide an item, unpublish or archive it instead. Deleted items can be restored from Backups, under Deleted items.</p>
              <form action={deleteResource.bind(null, res.key, id)} className="mt-2">
                <ConfirmButton label={`Delete this ${res.singular}`} confirmText={`Delete "${title}"? A copy is kept in revision history.`} className="btn border-danger text-danger" />
              </form>
            </section>
          )}
        </aside>
      )}
    </div>
  );
}
