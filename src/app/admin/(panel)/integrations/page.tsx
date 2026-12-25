import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { runGithubSync } from "../../actions";

export const metadata = { title: "Integrations" };

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ synced?: string }> }) {
  const { synced } = await searchParams;
  const [products, runs, pending] = await Promise.all([
    db.product.findMany({ where: { githubRepo: { not: "" } }, select: { name: true, githubRepo: true } }),
    db.integrationRun.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    db.release.findMany({ where: { approved: false, withdrawn: false }, include: { product: true }, orderBy: { publishedAt: "desc" } }),
  ]);
  return (
    <div className="max-w-4xl">
      <h1 className="text-4xl">Integrations</h1>
      {synced && <p role="status" className="mt-4 border-2 border-ok p-3">Synchronisation finished. Results are listed below.</p>}

      <section aria-labelledby="gh" className="mt-10">
        <h2 id="gh" className="text-2xl">GitHub releases</h2>
        <p className="mt-2 text-muted">
          Reads releases from public repositories only. New releases arrive unpublished until you approve them. If GitHub cannot be reached, published
          content is left as it is and the failure is recorded here. An optional read-only GITHUB_TOKEN raises GitHub's rate limit.
        </p>
        <ul className="mt-4 list-disc pl-5">{products.map((p) => <li key={p.githubRepo}>{p.name}: {p.githubRepo}</li>)}</ul>
        <form action={runGithubSync} className="mt-4"><button className="btn btn-primary">Check for new releases now</button></form>
      </section>

      <section aria-labelledby="pending" className="mt-12">
        <h2 id="pending" className="text-2xl">Waiting for approval</h2>
        <p className="mt-2 text-muted">Older test builds are cleared from this list automatically, so only the newest one waits here.</p>
        {pending.length === 0 ? <p className="mt-2 text-muted">Nothing waiting.</p> : (
          <ul className="mt-3 space-y-2">
            {pending.map((r) => <li key={r.id}><Link href={`/admin/r/releases/${r.id}`} className="underline">{r.product.name} {r.version}</Link> ({formatDate(r.publishedAt)}){r.channel === "BETA" ? ", test build (pre-release on GitHub): approve only if everyone should get it" : ""}</li>)}
          </ul>
        )}
      </section>

      <section aria-labelledby="log" className="mt-12">
        <h2 id="log" className="text-2xl">Recent runs</h2>
        <table className="table mt-3">
          <caption className="sr-only">Integration runs</caption>
          <thead><tr><th scope="col">When</th><th scope="col">Integration</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}><td>{formatDate(r.createdAt)} {r.createdAt.toISOString().slice(11, 16)}</td><td>{r.name}</td><td className={r.ok ? "" : "font-semibold text-danger"}>{r.ok ? "" : "Failed: "}{r.message}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="search" className="mt-12">
        <h2 id="search" className="text-2xl">Search engines</h2>
        <p className="mt-2 text-muted">
          Set GOOGLE_SITE_VERIFICATION and BING_SITE_VERIFICATION in the hosting environment, then submit /sitemap.xml in Google Search Console and Bing
          Webmaster Tools. Indexing is blocked automatically on staging addresses.
        </p>
      </section>
    </div>
  );
}
