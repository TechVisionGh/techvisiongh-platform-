import { db } from "@/lib/db";

export const metadata = { title: "Analytics" };

function p75(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.75 * s.length) - 1)];
}

export default async function AnalyticsPage() {
  const since = new Date(Date.now() - 30 * 86400000);
  const [views, topPages, devices, enquiries, releases, vitals] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({ by: ["path"], where: { createdAt: { gte: since } }, _count: { path: true }, orderBy: { _count: { path: "desc" } }, take: 15 }),
    db.pageView.groupBy({ by: ["device"], where: { createdAt: { gte: since } }, _count: { device: true } }),
    db.enquiry.count({ where: { createdAt: { gte: since } } }),
    db.release.findMany({ where: { downloads: { gt: 0 } }, include: { product: { select: { name: true } } }, orderBy: { downloads: "desc" }, take: 10 }),
    db.webVital.findMany({ where: { createdAt: { gte: since } }, select: { name: true, value: true } }),
  ]);
  const startViews = await db.pageView.count({ where: { createdAt: { gte: since }, path: "/start-a-project" } });
  const vit = (n: string) => p75(vitals.filter((v) => v.name === n).map((v) => v.value));
  const targets: [string, string, number, (v: number) => string][] = [
    ["LCP", "Largest Contentful Paint", 2500, (v) => `${(v / 1000).toFixed(2)} s`],
    ["INP", "Interaction to Next Paint", 200, (v) => `${Math.round(v)} ms`],
    ["CLS", "Cumulative Layout Shift", 0.1, (v) => v.toFixed(3)],
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">Analytics</h1>
      <p className="mt-2 text-muted">Last 30 days. No IP addresses or personal identifiers are recorded, and visitors who send Do Not Track or Global Privacy Control are not counted.</p>

      <dl className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-3">
        <div className="bg-paper p-5"><dt className="text-muted">Page views</dt><dd className="font-display text-4xl">{views}</dd></div>
        <div className="bg-paper p-5"><dt className="text-muted">Project enquiries</dt><dd className="font-display text-4xl">{enquiries}</dd></div>
        <div className="bg-paper p-5">
          <dt className="text-muted">Enquiry form conversion</dt>
          <dd className="font-display text-4xl">{startViews ? `${Math.round((enquiries / startViews) * 100)}%` : "No data"}</dd>
          <dd className="text-sm text-muted">Enquiries divided by visits to the project form</dd>
        </div>
      </dl>

      <section aria-labelledby="cwv" className="mt-12">
        <h2 id="cwv" className="text-2xl">Core Web Vitals (real visits, 75th percentile)</h2>
        <table className="table mt-3">
          <caption className="sr-only">Core Web Vitals</caption>
          <thead><tr><th scope="col">Metric</th><th scope="col">75th percentile</th><th scope="col">Target</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {targets.map(([k, label, target, fmt]) => {
              const v = vit(k);
              return (
                <tr key={k}>
                  <td>{label} ({k})</td>
                  <td>{v === null ? "No data yet" : fmt(v)}</td>
                  <td>{fmt(target)} or less</td>
                  <td className={v === null ? "" : v <= target ? "font-semibold text-ok" : "font-semibold text-danger"}>{v === null ? "" : v <= target ? "Meets target" : "Needs work"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="pages">
          <h2 id="pages" className="text-2xl">Most visited pages</h2>
          <table className="table mt-3">
            <caption className="sr-only">Most visited pages</caption>
            <thead><tr><th scope="col">Page</th><th scope="col">Views</th></tr></thead>
            <tbody>{topPages.map((p) => <tr key={p.path}><td className="break-all">{p.path}</td><td>{p._count.path}</td></tr>)}</tbody>
          </table>
        </section>
        <section aria-labelledby="dev">
          <h2 id="dev" className="text-2xl">Devices</h2>
          <table className="table mt-3">
            <caption className="sr-only">Device categories</caption>
            <thead><tr><th scope="col">Device</th><th scope="col">Views</th><th scope="col">Share</th></tr></thead>
            <tbody>{devices.map((d) => <tr key={d.device}><td>{d.device}</td><td>{d._count.device}</td><td>{views ? Math.round((d._count.device / views) * 100) : 0}%</td></tr>)}</tbody>
          </table>
          <h2 className="mt-10 text-2xl">Downloads through this site</h2>
          <table className="table mt-3">
            <caption className="sr-only">Downloads</caption>
            <thead><tr><th scope="col">Release</th><th scope="col">Downloads</th></tr></thead>
            <tbody>{releases.map((r) => <tr key={r.id}><td>{r.product.name} {r.version}</td><td>{r.downloads}</td></tr>)}</tbody>
          </table>
          <p className="mt-2 text-sm text-muted">Counts only downloads started from this website, not from GitHub directly.</p>
        </section>
      </div>
      <p className="mt-12 text-muted">Search performance (queries, impressions and clicks) is reported in Google Search Console and Bing Webmaster Tools.</p>
    </div>
  );
}
