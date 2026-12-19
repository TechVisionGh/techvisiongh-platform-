import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL, getSettings } from "@/lib/site";
import { CALL_MESSAGE, categoryLabel, formatDate, gallery, list, ownershipLabel, renderMarkdown, whatsappLink } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { StatusTag } from "@/components/Status";
import { Gallery } from "@/components/Gallery";
import { Testimonials } from "@/components/Testimonials";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const p = await db.project.findUnique({ where: { slug }, include: { business: true } });
  if (!p || ((!p.published || p.confidential) && !(await canPreview()))) return null;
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
    where: { published: true, confidential: false, id: { not: p.id }, OR: [{ category: p.category }, ...(p.businessId ? [{ businessId: p.businessId }] : [])] },
    take: 3, orderBy: { sortOrder: "asc" },
  });
  const sections: [string, string, string][] = [
    ["problem", "The problem", p.problem],
    ["objectives", "Objectives", p.objectives],
    ["requirements", "Project requirements", p.requirements],
    ["approach", "Development approach", p.approach],
    ["architecture", "System architecture", p.architecture],
    ["decisions", "Key technical decisions", p.decisions],
    ["experience", "User experience", p.experience],
    ["accessibility", "Accessibility", p.accessibility],
    ["challenges", "Technical challenges", p.challenges],
    ["solutions", "Solutions", p.solutions],
    ["outcomes", "Verified outcomes", p.outcomes],
  ];
  const present = sections.filter(([, , body]) => body.trim());
  const images = gallery(p.gallery);
  const relatedSlugs = Array.isArray(p.relatedServices) ? (p.relatedServices as string[]) : [];
  const relatedServices = relatedSlugs.length ? await db.service.findMany({ where: { slug: { in: relatedSlugs }, published: true }, select: { slug: true, name: true, summary: true } }) : [];
  const video = p.videoUrl ? youtubeEmbed(p.videoUrl) : null;
  const [quotes, settings] = await Promise.all([
    db.testimonial.findMany({ where: { published: true, verified: true, projectRef: p.slug }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, role: true, quote: true } }),
    getSettings(),
  ]);
  const callLink = whatsappLink(settings.contact.whatsapp, CALL_MESSAGE);

  return (
    <article className="shell py-14">
      {!p.published && (
        <div className="mb-6 border-2 border-warn p-4 text-warn">
          <p className="font-semibold">Preview: not published.{p.confidential ? " Confidential: internal record only." : ""}{!p.clientApproved && p.ownership === "CLIENT" ? " Client approval has not been recorded." : ""}</p>
          {p.needsReview && <p className="mt-1">{p.needsReview}</p>}
        </div>
      )}
      <Breadcrumbs items={[{ name: "Projects", path: "/projects" }, { name: p.name, path: `/projects/${p.slug}` }]} />

      <header className="mt-10 border-b border-ink pb-12">
        <div className="flex flex-wrap items-center gap-3">
          {p.logoUrl && <img src={p.logoUrl} alt={p.logoAlt} width={48} height={48} className="h-12 w-auto" />}
          <StatusTag status={p.status} /><span className="tag">{ownershipLabel[p.ownership]}</span><span className="tag">{categoryLabel[p.category]}</span>
        </div>
        <h1 className="mt-6 max-w-5xl text-4xl md:text-5xl">{p.name}</h1>
        <p className="mt-4 max-w-3xl text-xl text-muted">{p.summary}</p>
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

      {p.coverImage && images.length === 0 && <img src={p.coverImage} alt={p.coverAlt} className="mt-10 w-full rounded-xl border border-line" />}
      {images.length > 0 && <div className="mt-10 max-w-5xl"><Gallery shots={images} label={`${p.name} screenshots`} /></div>}

      <div className="mt-14 grid gap-14 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <ol className="sticky top-6 space-y-2 border-l border-line pl-4 text-sm">
            {present.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
            {list(p.features).length > 0 && <li><a href="#features">Key functionality</a></li>}
          </ol>
        </nav>
        <div className="lg:col-span-8 lg:col-start-5">
          {list(p.features).length > 0 && (
            <section aria-labelledby="features" className="mb-14">
              <h2 id="features" className="text-3xl">Key functionality</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {list(p.features).map((f) => <li key={f} className="border-l-2 border-accent pl-3">{f}</li>)}
              </ul>
            </section>
          )}
          {present.map(([id, title, body], i) => (
            <section key={id} aria-labelledby={id} className="mb-14">
              <p className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</p>
              <h2 id={id} className="mt-1 text-3xl">{title}</h2>
              <div className="prose-tv mt-4 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
            </section>
          ))}

          {video && (
            <section aria-labelledby="demo" className="mb-14">
              <h2 id="demo" className="text-3xl">Demonstration</h2>
              <iframe src={video} title={`${p.name} demonstration video`} className="mt-6 aspect-video w-full" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
            </section>
          )}
        </div>
      </div>

      {relatedServices.length > 0 && (
        <section aria-labelledby="services" className="mt-10 border-t border-line pt-12">
          <h2 id="services" className="text-2xl md:text-3xl">Services used in this project</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {relatedServices.map((s) => (
              <li key={s.slug} className="card p-5"><h3 className="font-sans text-lg font-semibold"><Link href={`/services/${s.slug}`}>{s.name}</Link></h3><p className="mt-1 text-sm text-muted">{s.summary}</p></li>
            ))}
          </ul>
        </section>
      )}

      <Testimonials items={quotes} title={`What people say about ${p.name}`} id="project-testimonials" invite={false} />

      <section aria-labelledby="like-this" className="band-navy mt-10 rounded-3xl p-8 md:p-12" data-theme="dark">
        <h2 id="like-this" className="text-3xl text-white">Want something like {p.name}?</h2>
        <p className="mt-3 max-w-2xl text-[#cfd6e6]">Tell us what you need. We reply with a written scope, and you can pay by milestone or in instalments.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/start-a-project" className="btn btn-primary">Start a project</Link>
          {callLink && <a href={callLink} rel="noopener noreferrer" className="btn border-white/50 text-white hover:bg-white hover:text-[#0a1630]">Book a free call on WhatsApp</a>}
        </div>
      </section>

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
