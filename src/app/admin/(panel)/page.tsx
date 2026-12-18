import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { paylockOverview } from "@/lib/paylock/overview";

export const metadata = { title: "Dashboard" };

export default async function DashboardHome() {
  const since = new Date(Date.now() - 30 * 86400000);
  const [enquiries, subs, releases, drafts, needsReview, views, downloads, runs, pl] = await Promise.all([
    db.enquiry.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.submission.count({ where: { handled: false } }),
    db.release.findMany({ where: { approved: false, withdrawn: false }, include: { product: true }, take: 5 }),
    db.article.count({ where: { status: "DRAFT" } }),
    db.project.findMany({ where: { needsReview: { not: "" } }, select: { id: true, name: true, needsReview: true, published: true } }),
    db.pageView.count({ where: { createdAt: { gte: since } } }),
    db.release.aggregate({ _sum: { downloads: true } }),
    db.integrationRun.findMany({ where: { ok: false, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 3 }),
    paylockOverview().catch(() => null),
  ]);

  return (
    <div>
      <h1 className="text-4xl">Dashboard</h1>
      <dl className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["New project enquiries", enquiries.length, "/admin/enquiries"],
          ["Unhandled messages", subs, "/admin/submissions"],
          ["Page views, last 30 days", views, "/admin/analytics"],
          ["Downloads through this site", downloads._sum.downloads ?? 0, "/admin/r/releases"],
        ].map(([k, v, href]) => (
          <div key={String(k)} className="bg-paper p-5">
            <dt className="text-muted">{k}</dt>
            <dd className="mt-1 font-display text-4xl"><Link href={String(href)} className="no-underline">{v}</Link></dd>
          </div>
        ))}
      </dl>

      {pl && (
        <section aria-labelledby="paylock" className="mt-10">
          <h2 id="paylock" className="text-2xl">PayLock instalment plans</h2>
          <dl className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Websites on a plan", pl.websites],
              ["Paused for late payment", pl.paused.length],
              ["Late, warning showing", pl.late],
              ["Company fees due", pl.feesDue.length],
            ].map(([k, v]) => (
              <div key={String(k)} className="bg-paper p-5">
                <dt className="text-muted">{k}</dt>
                <dd className="mt-1 font-display text-4xl"><Link href="/admin/paylock" className="no-underline">{v}</Link></dd>
              </div>
            ))}
          </dl>
          <p className="mt-3"><Link href="/admin/paylock" className="underline">Open PayLock</Link> · <Link href="/paylock-guide" className="underline">PayLock guide</Link></p>
        </section>
      )}

      {runs.length > 0 && (
        <section aria-labelledby="failures" className="mt-10 border-2 border-danger p-5">
          <h2 id="failures" className="font-sans text-lg font-semibold text-danger">Integration problems</h2>
          <ul className="mt-2">{runs.map((r) => <li key={r.id}>{formatDate(r.createdAt)}: {r.name}: {r.message}</li>)}</ul>
          <p className="mt-2">Published content was left unchanged. <Link href="/admin/integrations" className="underline">Open integrations</Link></p>
        </section>
      )}

      <div className="mt-12 grid gap-12 xl:grid-cols-2">
        <section aria-labelledby="todo">
          <h2 id="todo" className="text-2xl">Waiting for you</h2>
          <ul className="mt-4 space-y-3">
            {releases.map((r) => (
              <li key={r.id}><Link href={`/admin/r/releases/${r.id}`} className="underline">Approve release {r.product.name} {r.version}</Link></li>
            ))}
            {needsReview.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/r/projects/${p.id}`} className="underline">Review project: {p.name}</Link>{!p.published && " (unpublished)"}
                <p className="text-sm text-muted">{p.needsReview}</p>
              </li>
            ))}
            {pl?.needPlan.map((e) => (
              <li key={e.id}><Link href={`/admin/enquiries/${e.id}#plan`} className="underline">Create an instalment plan for {e.reference}: {e.businessName || e.name}</Link><p className="text-sm text-muted">{e.projectType}, asked to pay in instalments</p></li>
            ))}
            {pl?.codeMissing.map((x) => (
              <li key={`cm-${x.href}`}><Link href={x.href} className="font-semibold text-danger underline">PayLock code removed from {x.domain}: {x.name}</Link></li>
            ))}
            {pl?.paused.map((x) => (
              <li key={x.href}><Link href={x.href} className="underline">Website paused for late payment: {x.name}</Link></li>
            ))}
            {pl?.feesDue.map((x) => (
              <li key={x.href}><Link href={x.href} className="underline">PayLock fee due: {x.name}</Link><p className="text-sm text-muted">{x.paidUntil ? `Paid to ${formatDate(x.paidUntil)}` : "Not paid yet"}</p></li>
            ))}
            {drafts > 0 && <li><Link href="/admin/r/articles" className="underline">{drafts} draft articles, courses or research items</Link></li>}
          </ul>
        </section>
        <section aria-labelledby="recent">
          <h2 id="recent" className="text-2xl">Newest enquiries</h2>
          {enquiries.length === 0 ? <p className="mt-4 text-muted">No new enquiries.</p> : (
            <ul className="mt-4 border-t border-line">
              {enquiries.map((e) => (
                <li key={e.id} className="border-b border-line py-3">
                  <Link href={`/admin/enquiries/${e.id}`} className="font-semibold">{e.reference}</Link> · {e.name} · {e.projectType}
                  <p className="text-sm text-muted">{formatDate(e.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
