import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { DIRECTORY, ownershipLabel } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "Product directory: apps, platforms and software by need",
  description: "Every Tech Vision GH product in one place, grouped by need: commerce, telecommunications, entertainment, accessible computing, education, logistics and business operations.",
  path: "/apps",
});

type Entry = { key: string; cat: string; name: string; summary: string; kind: string; links: { href: string; label: string; external?: boolean }[]; logo?: string };

export default async function AppsPage() {
  const [businesses, products, clientProjects] = await Promise.all([
    db.business.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.product.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.project.findMany({ where: { published: true, confidential: false, ownership: "CLIENT" }, orderBy: { sortOrder: "asc" } }),
  ]);
  const entries: Entry[] = [
    ...businesses.filter((b) => b.directory && b.slug !== "kasa").map((b) => ({
      key: `b-${b.slug}`, cat: b.directory, name: b.name, summary: b.tagline, kind: ownershipLabel[b.ownership], logo: b.logoUrl,
      links: [
        { href: `/ecosystem/${b.slug}`, label: `About ${b.name}` },
        ...(b.websiteUrl ? [{ href: b.websiteUrl, label: "Website", external: true }] : []),
        ...(b.appUrl ? [{ href: b.appUrl, label: "Android app", external: true }] : []),
        ...(b.supportUrl ? [{ href: b.supportUrl, label: "Support", external: true }] : []),
      ],
    })),
    ...products.filter((p) => p.directory).map((p) => ({
      key: `p-${p.slug}`, cat: p.directory, name: p.name, summary: p.summary,
      kind: p.distribution === "included" ? "Included with Kasa Screen Reader" : `Free software · ${p.platform}`,
      links: [
        { href: `/downloads/${p.slug}`, label: p.distribution === "included" ? `About ${p.name}` : `Download ${p.name}` },
        ...(p.storeListingUrl ? [{ href: p.storeListingUrl, label: p.storeListingLabel || "Official store listing", external: true }] : []),
        ...(p.supportUrl ? [{ href: p.supportUrl, label: "Report a problem", external: true }] : []),
      ],
    })),
    ...clientProjects.filter((p) => p.directory).map((p) => ({
      key: `c-${p.slug}`, cat: p.directory, name: p.name, summary: p.summary, kind: `Client software · owned by ${p.clientName}`,
      links: [{ href: `/projects/${p.slug}`, label: "Read the case study" }],
    })),
  ];
  const groups = DIRECTORY.map((d) => ({ ...d, items: entries.filter((e) => e.cat === d.key) })).filter((g) => g.items.length);

  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Our Ecosystem", path: "/ecosystem" }, { name: "Product directory", path: "/apps" }]} />
      <div className="mt-8">
        <PageIntro eyebrow="Product directory" title="Find the right product for what you need">
          Platforms we run, free software we publish, and systems we built for clients. Client software belongs to the client and is listed as our work, not our product.
        </PageIntro>
      </div>
      <nav aria-label="Needs" className="mt-10">
        <ul className="flex flex-wrap gap-2">
          {groups.map((g) => <li key={g.key}><a href={`#${g.key}`} className="chip text-ink no-underline hover:bg-raised">{g.label}</a></li>)}
        </ul>
      </nav>
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={g.key} className="mt-14">
          <h2 id={g.key} className="text-2xl md:text-3xl">{g.label}</h2>
          <p className="mt-1 text-muted">{g.blurb}</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {g.items.map((e) => (
              <li key={e.key} className="card flex gap-4 p-6">
                {e.logo ? <img src={e.logo} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-lg bg-[#0a1630] object-contain p-1" /> : null}
                <div className="min-w-0">
                  <h3 className="text-xl">{e.name}</h3>
                  <p className="text-sm text-muted">{e.kind}</p>
                  <p className="mt-2">{e.summary}</p>
                  <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                    {e.links.map((l) => (
                      <li key={l.href}>
                        {l.external
                          ? <a href={l.href} rel="noopener" className="underline">{l.label}<span className="sr-only"> for {e.name} (external)</span></a>
                          : <Link href={l.href} className="underline">{l.label}</Link>}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
