import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getResource } from "@/lib/admin/resources";
import { formatDate } from "@/lib/content";

type Props = { params: Promise<{ resource: string }>; searchParams: Promise<{ q?: string; deleted?: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: getResource((await params).resource)?.label ?? "Content" };
}

function cell(v: unknown) {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v instanceof Date) return formatDate(v);
  if (v === null || v === undefined) return "";
  return String(v).replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export default async function ResourceList({ params, searchParams }: Props) {
  const res = getResource((await params).resource);
  if (!res) notFound();
  const { q = "", deleted } = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (db as any)[res.model];
  const where = q ? { [res.titleField]: { contains: q.slice(0, 100) } } : {};
  const rows: Record<string, unknown>[] = await d.findMany({
    where,
    orderBy: res.model === "release" ? { publishedAt: "desc" } : res.model === "redirect" ? { fromPath: "asc" } : { createdAt: "desc" },
    take: 500,
    ...(res.model === "release" ? { include: { product: { select: { name: true } } } } : {}),
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">{res.label}</h1>
        <Link href={`/admin/r/${res.key}/new`} className="btn btn-primary">Add {res.singular}</Link>
      </div>
      {deleted && <p role="status" className="mt-4 border-2 border-ok p-3">Deleted. A copy is kept in revision history.</p>}
      <form method="get" role="search" className="mt-6 flex max-w-lg items-end gap-3">
        <div className="field flex-1"><label htmlFor="q">Search by {res.fields.find((f) => f.name === res.titleField)?.label.toLowerCase()}</label><input id="q" name="q" defaultValue={q} className="input" /></div>
        <button className="btn btn-ghost">Search</button>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="table">
          <caption className="sr-only">{res.label}: {rows.length} items</caption>
          <thead><tr>{res.listColumns.map((c) => <th key={c.name} scope="col">{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                {res.listColumns.map((c, i) => {
                  const v = c.name === "product" ? (r.product as { name: string })?.name : r[c.name];
                  return i === 0 ? (
                    <th key={c.name} scope="row" className="!font-sans !text-base !normal-case !tracking-normal !text-ink">
                      <Link href={`/admin/r/${res.key}/${r.id}`} className="underline">{String(v || "(untitled)")}</Link>
                    </th>
                  ) : <td key={c.name}>{cell(v)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-4">Nothing here yet.</p>}
      </div>
    </div>
  );
}
