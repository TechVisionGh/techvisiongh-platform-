import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { formatBytes, formatDate, renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { FeedbackForm } from "@/components/forms/FeedbackForm";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const p = await db.product.findUnique({
    where: { slug },
    include: { releases: { where: { approved: true }, orderBy: { publishedAt: "desc" } } },
  });
  if (!p || (!p.published && !(await canPreview()))) return null;
  return p;
}

export async function generateMetadata({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.seoTitle || `Download ${p.name}`, description: p.seoDescription || p.summary, path: `/downloads/${p.slug}`, noindex: !p.published });
}

export default async function ProductPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const live = p.releases.filter((r) => !r.withdrawn);
  const stable = live.find((r) => r.channel === "STABLE");
  const beta = live.find((r) => r.channel === "BETA" && (!stable || r.publishedAt > stable.publishedAt));
  const sections: [string, string, string][] = [
    ["requirements", "System requirements", p.systemRequirements],
    ["install", "Installation", p.installation],
    ["issues", "Known issues", p.knownIssues],
    ["integrity", "File integrity and signing", p.signatureInfo],
  ];

  const DownloadButton = ({ r, label }: { r: NonNullable<typeof stable>; label: string }) => (
    <div className="border border-ink p-6">
      <p className="font-mono text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl">Version {r.version}</p>
      <p className="text-muted">Released {formatDate(r.publishedAt)}</p>
      <a href={`/api/download/${r.id}`} className="btn btn-primary mt-5 w-full">
        {r.assetName ? `Download ${r.assetName}` : `Download ${p.name} ${r.version}`}
        {r.assetSize ? <span className="font-normal"> ({formatBytes(r.assetSize)})</span> : null}
      </a>
      {!r.assetUrl && <p className="mt-2 text-sm text-muted">Opens the GitHub release page, where the file is listed under Assets.</p>}
      {r.sha256 && <p className="mt-3 break-all font-mono text-xs">SHA-256: {r.sha256}</p>}
    </div>
  );

  return (
    <article className="shell py-14">
      {!p.published && <p className="mb-6 border-2 border-warn p-3 font-semibold text-warn">Preview: this product page is not published.</p>}
      <Breadcrumbs items={[{ name: "Software Downloads", path: "/downloads" }, { name: p.name, path: `/downloads/${p.slug}` }]} />
      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <header className="lg:col-span-7">
          <p className="eyebrow">{p.platform}</p>
          <h1 className="mt-5 text-5xl md:text-7xl">{p.name}</h1>
          <p className="mt-6 text-xl text-muted">{p.summary}</p>
          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div><dt className="text-sm text-muted">Stage</dt><dd className="font-semibold">{p.stage}</dd></div>
            {p.license && <div><dt className="text-sm text-muted">Licence</dt><dd className="font-semibold">{p.license}</dd></div>}
            {p.githubRepo && <div><dt className="text-sm text-muted">Source</dt><dd><a href={`https://github.com/${p.githubRepo}`} rel="noopener" className="underline">GitHub</a></dd></div>}
          </dl>
        </header>
        <div className="grid content-start gap-4 lg:col-span-4 lg:col-start-9">
          {stable && <DownloadButton r={stable} label="Stable release" />}
          {beta && <DownloadButton r={beta} label="Beta channel" />}
          {!stable && !beta && (
            <p className="border border-line p-6">
              {p.name} is not downloaded separately. {p.slug.startsWith("kasa-") ? <>It comes with <Link href="/downloads/kasa-screen-reader" className="underline">Kasa Screen Reader</Link>.</> : "No release is published yet."}
            </p>
          )}
        </div>
      </div>

      <div className="mt-16 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {p.body && <div className="prose-tv text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />}
          {sections.filter(([, , b]) => b.trim()).map(([id, title, body]) => (
            <section key={id} aria-labelledby={id} className="mt-14">
              <h2 id={id} className="text-3xl">{title}</h2>
              <div className="prose-tv mt-4 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
            </section>
          ))}
          {live.length > 0 && (
            <section aria-labelledby="history" className="mt-14">
              <h2 id="history" className="text-3xl">Release history</h2>
              <ol className="mt-6 border-t border-line">
                {live.map((r) => (
                  <li key={r.id} id={`v${r.version}`} className="border-b border-line py-6">
                    <h3 className="font-sans text-xl font-semibold">
                      {r.title || `Version ${r.version}`} <span className="tag ml-2">{r.channel === "BETA" ? "Beta" : "Stable"}</span>
                    </h3>
                    <p className="text-sm text-muted"><time dateTime={r.publishedAt.toISOString()}>{formatDate(r.publishedAt)}</time>{r.pageUrl && <> · <a href={r.pageUrl} rel="noopener" className="underline">Release page on GitHub</a></>}</p>
                    {r.notes && <div className="prose-tv mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(r.notes) }} />}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <aside className="lg:col-span-4 lg:col-start-9" aria-labelledby="support">
          <h2 id="support" className="text-2xl">Support</h2>
          <ul className="mt-4 space-y-2">
            {p.docsUrl && <li><a href={p.docsUrl} rel="noopener" className="underline">User guide and documentation</a></li>}
            {p.supportUrl && <li><a href={p.supportUrl} rel="noopener" className="underline">Report a bug on GitHub</a></li>}
          </ul>
          <h3 className="mt-8 font-sans text-lg font-semibold">Or ask us directly</h3>
          <div className="mt-4"><FeedbackForm kind="SUPPORT" messageLabel={`Your question about ${p.name}`} /></div>
        </aside>
      </div>

      <JsonLd data={{
        "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.summary,
        operatingSystem: p.platform, applicationCategory: "AccessibilityApplication", url: `${SITE_URL}/downloads/${p.slug}`,
        ...(stable ? { softwareVersion: stable.version, datePublished: stable.publishedAt.toISOString().slice(0, 10) } : {}),
        ...(p.license ? { license: p.license } : {}),
        offers: { "@type": "Offer", price: "0", priceCurrency: "GHS" },
        publisher: { "@id": `${SITE_URL}/#organization` },
      }} />
    </article>
  );
}
