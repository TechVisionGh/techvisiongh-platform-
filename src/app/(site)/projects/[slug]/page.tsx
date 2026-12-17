import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { categoryLabel, formatDate, gallery, list, ownershipLabel, renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { StatusTag } from "@/components/Status";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const p = await db.project.findUnique({ where: { slug }, include: { business: true } });
  if (!p || (!p.published && !(await canPreview()))) return null;
  return p;
}

export async function generateMetadata({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.seoTitle || `${p.name} case study`, description: p.seoDescription || p.summary.slice(0, 160), path: `/projects/${p.slug}`, image: p.coverImage || undefined, noindex: !p.published, type: "article" });
}

function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

export default async function ProjectPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const related = await db.project.findMany({
    where: { published: true, id: { not: p.id }, OR: [{ category: p.category }, ...(p.businessId ? [{ businessId: p.businessId }] : [])] },
    take: 3, orderBy: { sortOrder: "asc" },
  });
  const sections: [string, string, string][] = [
    ["overview", "Project overview", p.summary],
    ["problem", "The problem", p.problem],
    ["objectives", "Objectives", p.objectives],
    ["approach", "Development approach", p.approach],
    ["architecture", "System architecture", p.architecture],
    ["experience", "User experience", p.experience],
    ["accessibility", "Accessibility", p.accessibility],
    ["challenges", "Technical challenges", p.challenges],
    ["solutions", "Solutions", p.solutions],
    ["outcomes", "Verified outcomes", p.outcomes],
  ];
  const present = sections.filter(([, , body]) => body.trim());
  const images = gallery(p.gallery);
  const video = p.videoUrl ? youtubeEmbed(p.videoUrl) : null;

  return (
    <article className="shell py-14">
      {!p.published && (
        <div className="mb-6 border-2 border-warn p-4 text-warn">
          <p className="font-semibold">Preview: not published.{!p.clientApproved && p.ownership === "CLIENT" ? " Client approval has not been recorded." : ""}</p>
          {p.needsReview && <p className="mt-1">{p.needsReview}</p>}
        </div>
      )}
      <Breadcrumbs items={[{ name: "Projects", path: "/projects" }, { name: p.name, path: `/projects/${p.slug}` }]} />

      <header className="mt-10 border-b border-ink pb-12">
        <div className="flex flex-wrap gap-2"><StatusTag status={p.status} /><span className="tag">{ownershipLabel[p.ownership]}</span><span className="tag">{categoryLabel[p.category]}</span></div>
        <h1 className="mt-6 max-w-5xl text-5xl md:text-7xl">{p.name}</h1>
        <dl className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-sm text-muted">{p.ownership === "CLIENT" ? "Client (owner)" : "Owner"}</dt><dd className="font-semibold">{p.ownership === "CLIENT" ? p.clientName : "Tech Vision GH"}</dd></div>
          <div><dt className="text-sm text-muted">Industry and country</dt><dd className="font-semibold">{[p.industry, p.country].filter(Boolean).join(", ")}</dd></div>
          {p.launchDate && <div><dt className="text-sm text-muted">Launched</dt><dd className="font-semibold">{formatDate(p.launchDate)}</dd></div>}
          {p.business?.partnerCredit && p.business.ownership !== "COLLABORATION" && <div><dt className="text-sm text-muted">Acknowledgement</dt><dd>{p.business.partnerCredit}</dd></div>}
          <div><dt className="text-sm text-muted">Technology</dt><dd className="font-semibold">{list(p.technologies).join(", ")}</dd></div>
        </dl>
        <div className="mt-10 flex flex-wrap gap-4">
          {p.websiteUrl && <a href={p.websiteUrl} rel="noopener" className="btn btn-primary">Visit the live website</a>}
          {p.downloadUrl && <Link href={p.downloadUrl} className="btn btn-primary">Download</Link>}
          {p.repoUrl && <a href={p.repoUrl} rel="noopener" className="btn btn-ghost">Source code on GitHub</a>}
        </div>
      </header>

      {p.coverImage && <img src={p.coverImage} alt={p.coverAlt} className="mt-12 w-full border border-line" />}

      <div className="mt-14 grid gap-14 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <ol className="sticky top-6 space-y-2 border-l border-line pl-4 text-sm">
            {present.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
            {list(p.features).length > 0 && <li><a href="#features">Key functionality</a></li>}
          </ol>
        </nav>
        <div className="lg:col-span-8 lg:col-start-5">
          {present.map(([id, title, body], i) => (
            <section key={id} aria-labelledby={id} className="mb-14">
              <p className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</p>
              <h2 id={id} className="mt-1 text-3xl">{title}</h2>
              <div className="prose-tv mt-4 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
              {id === "overview" && list(p.features).length > 0 && (
                <div className="mt-10">
                  <h2 id="features" className="text-3xl">Key functionality</h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {list(p.features).map((f) => <li key={f} className="border-l-2 border-accent pl-3">{f}</li>)}
                  </ul>
                </div>
              )}
            </section>
          ))}

          {images.length > 0 && (
            <section aria-labelledby="screens" className="mb-14">
              <h2 id="screens" className="text-3xl">Screenshots</h2>
              <ul className="mt-6 grid gap-6 sm:grid-cols-2">
                {images.map((img) => <li key={img.src}><img src={img.src} alt={img.alt} loading="lazy" className="w-full border border-line" /></li>)}
              </ul>
            </section>
          )}

          {video && (
            <section aria-labelledby="demo" className="mb-14">
              <h2 id="demo" className="text-3xl">Demonstration</h2>
              <iframe src={video} title={`${p.name} demonstration video`} className="mt-6 aspect-video w-full" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
            </section>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-10 border-t border-line pt-14">
          <h2 id="related" className="text-3xl">Related projects</h2>
          <ul className="mt-6 grid gap-6 md:grid-cols-3">
            {related.map((r) => (
              <li key={r.id} className="border border-line p-6">
                <StatusTag status={r.status} />
                <h3 className="mt-3 text-xl"><Link href={`/projects/${r.slug}`}>{r.name}</Link></h3>
                <p className="mt-2 text-muted">{r.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.ownership === "OWNED" && p.downloadUrl && (
        <JsonLd data={{
          "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.name, description: p.summary,
          applicationCategory: "AccessibilityApplication", operatingSystem: "Windows",
          url: `${SITE_URL}/projects/${p.slug}`, publisher: { "@id": `${SITE_URL}/#organization` },
          offers: { "@type": "Offer", price: "0", priceCurrency: "GHS" },
        }} />
      )}
    </article>
  );
}
