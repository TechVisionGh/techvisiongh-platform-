import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import type { Release } from "@prisma/client";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { formatBytes, formatDate, gallery, renderMarkdown } from "@/lib/content";
import { syncDue, syncGithubReleases } from "@/lib/github";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { FeedbackForm } from "@/components/forms/FeedbackForm";
import { Gallery } from "@/components/Gallery";
import { VideoBlock } from "@/components/VideoBlock";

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
  return pageMetadata({
    title: p.seoTitle || `Download ${p.name}`,
    description: p.seoDescription || p.summary,
    path: `/downloads/${p.slug}`,
    noindex: !p.published,
    image: `/og?title=${encodeURIComponent(p.name)}&kind=${encodeURIComponent("Software")}`,
  });
}

function fileLabel(r: Release, product: string) {
  return r.assetName ? `${r.assetName}${r.assetSize ? `, ${formatBytes(r.assetSize)}` : ""}` : `${product} ${r.version}`;
}

export default async function ProductPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();

  // Check GitHub for new releases at most every 30 minutes, after the page has been sent.
  if (p.githubRepo && syncDue(p.lastSyncAt)) after(() => syncGithubReleases(p.id).catch(() => undefined));

  const live = p.releases.filter((r) => !r.withdrawn);
  const latest = live.find((r) => r.channel === "STABLE") ?? null;
  const preview = live.find((r) => r.channel === "BETA" && (!latest || r.publishedAt > latest.publishedAt)) ?? null;
  const parent = p.includedIn ? await db.product.findUnique({ where: { slug: p.includedIn }, select: { name: true, slug: true, published: true } }) : null;
  const isBetaProduct = /beta/i.test(p.stage);
  const shots = gallery(p.gallery);

  const sections: [string, string, string][] = [
    ["requirements", "System requirements", p.systemRequirements],
    ["install", "Installation", p.installation],
    ["issues", "Known issues", p.knownIssues],
  ];

  const DownloadCard = ({ r, heading }: { r: Release; heading: string }) => (
    <div className="card p-6">
      <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-muted">{heading}</h2>
      <p className="mt-2 font-display text-3xl">Version {r.version}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Released</dt><dd>{formatDate(r.publishedAt)}</dd>
        {r.assetSize ? <><dt className="text-muted">File size</dt><dd>{formatBytes(r.assetSize)}</dd></> : null}
        {(r.osSupport || p.platform) && <><dt className="text-muted">Works on</dt><dd>{r.osSupport || p.platform}</dd></>}
      </dl>
      {r.assetUrl ? (
        <a href={`/api/download/${r.id}`} className="btn btn-primary mt-5 w-full" download>
          Download {fileLabel(r, p.name)}
        </a>
      ) : (
        <p className="mt-5 text-sm">The installer file for this version is not listed yet.</p>
      )}
      {r.pageUrl && <p className="mt-3 text-sm"><a href={r.pageUrl} rel="noopener" className="underline">Release page on GitHub for version {r.version}</a></p>}
      {r.sha256 && (
        <div className="mt-4 text-sm">
          <p className="font-semibold">SHA-256 checksum</p>
          <p className="mt-1 break-all rounded-lg bg-paper p-2 font-mono text-xs">{r.sha256}</p>
        </div>
      )}
    </div>
  );

  return (
    <article className="shell py-12">
      {!p.published && <p className="mb-6 border-2 border-warn p-3 font-semibold text-warn">Preview: this product page is not published.</p>}
      <Breadcrumbs items={[{ name: "Software Downloads", path: "/downloads" }, { name: p.name, path: `/downloads/${p.slug}` }]} />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_24rem]">
        <header>
          <div className="flex items-center gap-4">
            {p.logoUrl && <img src={p.logoUrl} alt={p.logoAlt} width={56} height={56} className="h-14 w-14 rounded-xl" />}
            <p className="text-sm font-semibold uppercase tracking-wider text-muted">{p.platform}</p>
          </div>
          <h1 className="mt-4 text-4xl md:text-5xl">{p.name}</h1>
          <p className="mt-4 text-xl text-muted">{p.summary}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><dt className="text-sm text-muted">Product stage</dt><dd className="font-semibold">{p.stage}</dd></div>
            {p.license && <div><dt className="text-sm text-muted">Licence</dt><dd className="font-semibold">{p.license}</dd></div>}
            {p.githubRepo && <div><dt className="text-sm text-muted">Source code</dt><dd><a href={`https://github.com/${p.githubRepo}`} rel="noopener" className="underline">Official repository</a></dd></div>}
            <div><dt className="text-sm text-muted">Price</dt><dd className="font-semibold">Free</dd></div>
          </dl>
          {isBetaProduct && latest && (
            <p className="mt-6 rounded-xl border border-line bg-surface p-4">
              <strong>About “beta”:</strong> {p.name} as a whole is still in beta, so features may change and you may meet bugs.
              Each version on this page is a finished, published release of that beta software, not a test build.
            </p>
          )}
          {p.distribution === "included" && (
            <p className="mt-6 rounded-xl border-2 border-accent p-4 text-lg">
              <strong>{p.name} is not a separate download.</strong> It is part of{" "}
              {parent?.published ? <Link href={`/downloads/${parent.slug}`} className="underline">{parent.name}</Link> : "Kasa Screen Reader"}: install that and {p.name} is included.
            </p>
          )}
        </header>
        <div className="grid content-start gap-4">
          {latest && <DownloadCard r={latest} heading={isBetaProduct ? "Latest beta release" : "Latest release"} />}
          {preview && <DownloadCard r={preview} heading="Pre-release for testers" />}
          {p.storeListingUrl && (
            <div className="card p-5">
              <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-muted">Also available from</h2>
              <p className="mt-2"><a href={p.storeListingUrl} rel="noopener" className="font-semibold underline">{p.storeListingLabel || "Official store listing"}</a></p>
              <p className="mt-1 text-sm text-muted">Store versions can lag behind this page while a new release is reviewed.</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {shots.length > 0 && <Gallery shots={shots} label={`${p.name} screenshots`} />}
          {p.videoUrl && <div className="mt-10"><VideoBlock url={p.videoUrl} title={`${p.name} demonstration`} transcript={p.transcript} /></div>}
          {p.body && <div className="prose-tv mt-10 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />}
          {sections.filter(([, , b]) => b.trim()).map(([id, title, body]) => (
            <section key={id} aria-labelledby={id} className="mt-12">
              <h2 id={id} className="text-2xl md:text-3xl">{title}</h2>
              <div className="prose-tv mt-4 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
            </section>
          ))}
          <section aria-labelledby="integrity" className="mt-12">
            <h2 id="integrity" className="text-2xl md:text-3xl">File integrity and signing</h2>
            <div className="prose-tv mt-4 text-lg">
              {p.signatureInfo ? <div dangerouslySetInnerHTML={{ __html: renderMarkdown(p.signatureInfo) }} /> : <p>Signing information has not been published for this product.</p>}
              <p>
                To check a downloaded file on Windows, open PowerShell and run <code>Get-FileHash</code> followed by the path to the file. The result must
                match the SHA-256 checksum shown for that version on this page.
              </p>
            </div>
          </section>
          {live.length > 0 && (
            <section aria-labelledby="history" className="mt-12">
              <h2 id="history" className="text-2xl md:text-3xl">Changelog and previous versions</h2>
              {p.githubRepo && <p className="mt-3"><Link href={`/downloads/${p.slug}/whats-new`} className="underline">What&apos;s new in every version, from the oldest to the newest</Link></p>}
              <ol className="mt-6 border-t border-line">
                {live.map((r) => (
                  <li key={r.id} id={`v${r.version}`} className="border-b border-line py-6">
                    <h3 className="font-sans text-xl font-semibold">
                      {r.title || `Version ${r.version}`} <span className="tag ml-2">{r.channel === "BETA" ? "Pre-release" : "Release"}</span>
                    </h3>
                    <p className="text-sm text-muted"><time dateTime={r.publishedAt.toISOString()}>{formatDate(r.publishedAt)}</time>{r.assetSize ? ` · ${formatBytes(r.assetSize)}` : ""}</p>
                    {r.notes && <div className="prose-tv mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(r.notes) }} />}
                    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                      {r.assetUrl && <a href={`/api/download/${r.id}`} className="underline" download>Download {fileLabel(r, p.name)}</a>}
                      {r.pageUrl && <a href={r.pageUrl} rel="noopener" className="underline">Release page for {r.version}</a>}
                    </p>
                    {r.sha256 && <p className="mt-2 break-all font-mono text-xs text-muted">SHA-256: {r.sha256}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <aside className="min-w-0" aria-labelledby="support">
          <h2 id="support" className="text-2xl">Help and support</h2>
          <ul className="mt-4 space-y-2">
            {p.docsUrl && <li><a href={p.docsUrl} rel="noopener" className="underline">User guide</a></li>}
            {p.githubRepo && <li><Link href={`/downloads/${p.slug}/whats-new`} className="underline">What&apos;s new, every version</Link></li>}
            {p.supportUrl && <li><a href={p.supportUrl} rel="noopener" className="underline">Report a bug on GitHub</a></li>}
            <li><Link href="/learn" className="underline">Tutorials and guides</Link></li>
          </ul>
          <h3 className="mt-8 font-sans text-lg font-semibold">Ask us directly</h3>
          <div className="mt-4"><FeedbackForm kind="SUPPORT" messageLabel={`Your question about ${p.name}`} /></div>
        </aside>
      </div>

      <JsonLd data={{
        "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.summary,
        operatingSystem: p.platform, applicationCategory: "AccessibilityApplication", url: `${SITE_URL}/downloads/${p.slug}`,
        ...(latest ? { softwareVersion: latest.version, datePublished: latest.publishedAt.toISOString().slice(0, 10), ...(latest.assetSize ? { fileSize: formatBytes(latest.assetSize) } : {}) } : {}),
        ...(p.license ? { license: p.license } : {}),
        offers: { "@type": "Offer", price: "0", priceCurrency: "GHS" },
        publisher: { "@id": `${SITE_URL}/#organization` },
      }} />
    </article>
  );
}
