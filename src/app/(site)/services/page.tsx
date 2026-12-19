import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { formatPriceFrom, list } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "Software development services in Ghana",
  description: "Websites, e-commerce, Android and desktop apps, school and business systems, accessibility engineering, integrations, SEO and training from Tech Vision GH.",
  path: "/services",
});

export default async function ServicesPage() {
  const services = await db.service.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } });
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Services", path: "/services" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Services" title="Clear deliverables, written scope, payment by milestone">
          Every service page lists exactly what you receive, who it is for and how we work. Not sure which you need? <Link href="/start-a-project" className="underline">Describe your project</Link> and we will advise.
        </PageIntro>
      </div>
      <ol className="mt-16 border-t border-ink">
        {services.map((s, i) => (
          <li key={s.id} className="grid gap-4 border-b border-line py-8 md:grid-cols-[4rem_1.1fr_1.4fr]">
            <span className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-2xl md:text-3xl"><Link href={`/services/${s.slug}`} className="no-underline hover:underline">{s.name}</Link></h2>
              <p className="mt-2 text-muted">{s.summary}</p>
              {formatPriceFrom(s.priceFrom, s.priceCurrency) && (
                <p className="mt-3"><span className="font-semibold">{formatPriceFrom(s.priceFrom, s.priceCurrency)}</span>{s.priceNote && <span className="text-muted">, {s.priceNote}</span>}</p>
              )}
            </div>
            <ul className="grid list-disc gap-1 pl-5 text-sm sm:grid-cols-2" aria-label={`What you receive: ${s.name}`}>
              {list(s.deliverables).map((d) => <li key={d}>{d}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
