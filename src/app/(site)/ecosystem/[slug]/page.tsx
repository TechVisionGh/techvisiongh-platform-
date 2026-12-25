import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { capabilities, capabilityStateLabel, ownershipLabel } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { StatusTag } from "@/components/Status";
import { Gallery } from "@/components/Gallery";
import { gallery } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const b = await db.business.findUnique({ where: { slug }, include: { projects: { where: { published: true, confidential: false }, orderBy: { sortOrder: "asc" } } } });
  if (!b || (!b.published && !(await canPreview()))) return null;
  return b;
}

export async function generateMetadata({ params }: Props) {
  const b = await load((await params).slug);
  if (!b) return {};
  return pageMetadata({ title: b.seoTitle || b.name, description: b.seoDescription || b.description.slice(0, 160), path: `/ecosystem/${b.slug}`, image: b.logoUrl || undefined, noindex: !b.published });
}

export default async function BusinessPage({ params }: Props) {
  const b = await load((await params).slug);
  if (!b) {
    // A platform that was removed may have a saved redirect, for example to the Academy.
    const r = await db.redirect.findUnique({ where: { fromPath: `/ecosystem/${(await params).slug}` } }).catch(() => null);
    if (r) permanentRedirect(r.toPath);
    notFound();
  }
  const caps = capabilities(b.capabilities);
  const groups = (["live", "in-development", "planned"] as const).map((s) => ({ state: s, items: caps.filter((c) => c.state === s) })).filter((g) => g.items.length);

  return (
    <article className="shell py-14">
      {!b.published && <p className="mb-6 border-2 border-warn p-3 font-semibold text-warn">Preview: this page is not published.</p>}
      <Breadcrumbs items={[{ name: "Our Ecosystem", path: "/ecosystem" }, { name: b.name, path: `/ecosystem/${b.slug}` }]} />
      <header className="mt-10 grid gap-10 border-b border-ink pb-14 md:grid-cols-12">
        <div className="md:col-span-8">
          {b.logoUrl && <img src={b.logoUrl} alt={b.logoAlt} width={64} height={64} className="mb-4 h-16 w-auto rounded-xl bg-[#0a1630] p-1" />}
          <p className="eyebrow">{b.category}</p>
          <h1 className="mt-5 text-4xl md:text-5xl">{b.name}</h1>
          <p className="mt-6 text-2xl text-muted">{b.tagline}</p>
        </div>
        <dl className="grid content-end gap-4 md:col-span-4">
          <div><dt className="text-sm text-muted">Status</dt><dd className="font-semibold">{b.statusLabel}</dd></div>
          <div><dt className="text-sm text-muted">Relationship</dt><dd className="font-semibold">{ownershipLabel[b.ownership]}{b.partnerCredit && b.ownership === "COLLABORATION" ? `, with ${b.partnerCredit}` : ""}</dd></div>
          {b.partnerCredit && b.ownership !== "COLLABORATION" && <div><dt className="text-sm text-muted">Acknowledgement</dt><dd>{b.partnerCredit}</dd></div>}
          {b.websiteUrl && <div><dt className="text-sm text-muted">Website</dt><dd><a href={b.websiteUrl} rel="noopener" className="underline">{new URL(b.websiteUrl).hostname}</a></dd></div>}
        </dl>
      </header>

      <div className="mt-14 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xl leading-relaxed">{b.description}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {b.websiteUrl && <a href={b.websiteUrl} rel="noopener" className="btn btn-primary">Go to {b.name}</a>}
            {b.appUrl && <a href={b.appUrl} rel="noopener" className="btn btn-ghost">Get the {b.name} app</a>}
            {b.supportUrl && <a href={b.supportUrl} rel="noopener" className="btn-quiet">Support</a>}
          </div>
          {b.appSummary && <p className="mt-3 text-muted">{b.appSummary}</p>}
          {gallery(b.gallery).length > 0 && <div className="mt-10 max-w-5xl"><Gallery shots={gallery(b.gallery)} label={`${b.name} screenshots`} /></div>}
        </div>
        <section aria-labelledby="caps" className="lg:col-span-5">
          <h2 id="caps" className="text-3xl">Capabilities</h2>
          <p className="mt-2 text-muted">Labelled by what is available today.</p>
          {groups.map((g) => (
            <div key={g.state} className="mt-8">
              <h3 className="font-sans text-lg font-semibold">{capabilityStateLabel[g.state]}</h3>
              <ul className="mt-3 border-t border-line">
                {g.items.map((c) => <li key={c.label} className="border-b border-line py-3">{c.label}</li>)}
              </ul>
            </div>
          ))}
        </section>
      </div>

      {b.projects.length > 0 && (
        <section aria-labelledby="related" className="mt-20">
          <h2 id="related" className="text-3xl">Case studies</h2>
          <ul className="mt-6 grid gap-6 md:grid-cols-2">
            {b.projects.map((p) => (
              <li key={p.id} className="border border-line p-6">
                <StatusTag status={p.status} />
                <h3 className="mt-3 text-2xl"><Link href={`/projects/${p.slug}`}>{p.name}</Link></h3>
                <p className="mt-2 text-muted">{p.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
