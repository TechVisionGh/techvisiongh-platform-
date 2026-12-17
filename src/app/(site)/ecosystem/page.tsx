import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { capabilities, ownershipLabel } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "Our ecosystem: businesses and products of Tech Vision GH",
  description: "Netwave Solution, Netwave Store, Netwave Gig Connect and the Kasa assistive technology family: the platforms Tech Vision GH builds and operates.",
  path: "/ecosystem",
});

export default async function EcosystemPage() {
  const businesses = await db.business.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } });
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Our Ecosystem", path: "/ecosystem" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Our ecosystem" title="Platforms we own and operate">
          Each business has its own identity and customers. Tech Vision GH designs, builds and runs them. Commissioned client work is listed separately under{" "}
          <Link href="/projects?ownership=CLIENT" className="underline">client projects</Link>.
        </PageIntro>
      </div>
      <ul className="mt-16 grid gap-px border border-line bg-line md:grid-cols-2">
        {businesses.map((b) => {
          const caps = capabilities(b.capabilities);
          return (
            <li key={b.id} className="flex flex-col bg-paper p-8 md:p-10">
              <div className="flex items-center justify-between gap-4">
                {b.logoUrl ? <img src={b.logoUrl} alt={b.logoAlt} className="h-12 w-auto" /> : <span className="font-mono text-sm text-muted">{b.category}</span>}
                <span className={`tag tag-dot ${b.statusLabel === "Live" ? "tag-live" : "tag-dev"}`}>{b.statusLabel}</span>
              </div>
              <h2 className="mt-8 text-4xl"><Link href={`/ecosystem/${b.slug}`} className="no-underline hover:underline">{b.name}</Link></h2>
              <p className="mt-2 text-lg text-muted">{b.tagline}</p>
              <p className="mt-5">{b.description}</p>
              <p className="mt-6 font-mono text-xs uppercase tracking-wider text-muted">{ownershipLabel[b.ownership]} · {caps.filter((c) => c.state === "live").length} live capabilities</p>
              <div className="mt-auto flex flex-wrap gap-4 pt-8">
                <Link href={`/ecosystem/${b.slug}`} className="btn btn-ghost">About {b.name}</Link>
                {b.websiteUrl && <a href={b.websiteUrl} rel="noopener" className="btn-quiet">Visit website<span className="sr-only">: {b.name}</span></a>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
