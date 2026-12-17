import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "Software downloads: Kasa Screen Reader, NVDA add-ons and more",
  description: "Download free software from Tech Vision GH: Kasa Screen Reader for Windows and the Chat Media Access add-on for NVDA. Release notes, requirements and support.",
  path: "/downloads",
});

export default async function DownloadsPage() {
  const products = await db.product.findMany({
    where: { published: true },
    orderBy: { sortOrder: "asc" },
    include: { releases: { where: { approved: true, withdrawn: false }, orderBy: { publishedAt: "desc" }, take: 1 } },
  });
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Software Downloads", path: "/downloads" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Download centre" title="Software from Tech Vision GH">
          Versions and dates come from our published releases. Files are hosted on GitHub Releases, where you can check each release yourself.
        </PageIntro>
      </div>
      <table className="table mt-16">
        <caption className="sr-only">Available software</caption>
        <thead>
          <tr><th scope="col">Software</th><th scope="col">Platform</th><th scope="col">Latest version</th><th scope="col">Stage</th></tr>
        </thead>
        <tbody>
          {products.map((p) => {
            const r = p.releases[0];
            return (
              <tr key={p.id}>
                <th scope="row" className="!font-sans !text-base !normal-case !tracking-normal !text-ink">
                  <Link href={`/downloads/${p.slug}`} className="font-display text-2xl">{p.name}</Link>
                  <p className="mt-1 max-w-xl font-normal text-muted">{p.summary}</p>
                </th>
                <td>{p.platform}</td>
                <td>{r ? <>{r.version}<br /><span className="text-sm text-muted">{formatDate(r.publishedAt)}</span></> : <span className="text-muted">Included with Kasa</span>}</td>
                <td><span className="tag">{p.stage}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
