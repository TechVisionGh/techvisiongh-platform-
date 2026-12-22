import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canPreview } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { formatPriceFrom, list, renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const s = await db.service.findUnique({ where: { slug } });
  if (!s || (!s.published && !(await canPreview()))) return null;
  return s;
}

export async function generateMetadata({ params }: Props) {
  const s = await load((await params).slug);
  if (!s) return {};
  return pageMetadata({ title: s.seoTitle || s.name, description: s.seoDescription || s.summary, path: `/services/${s.slug}`, noindex: !s.published });
}

export default async function ServicePage({ params }: Props) {
  const s = await load((await params).slug);
  if (!s) notFound();
  const others = await db.service.findMany({ where: { published: true, id: { not: s.id } }, orderBy: { sortOrder: "asc" }, take: 6, select: { slug: true, name: true } });
  return (
    <article className="shell py-14">
      <Breadcrumbs items={[{ name: "Services", path: "/services" }, { name: s.name, path: `/services/${s.slug}` }]} />
      <header className="mt-10 max-w-4xl">
        <p className="eyebrow">Service</p>
        <h1 className="mt-5 text-4xl md:text-5xl">{s.name}</h1>
        <p className="mt-6 text-2xl text-muted">{s.summary}</p>
      </header>

      <div className="mt-16 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <section aria-labelledby="who">
            <h2 id="who" className="text-3xl">Who it is for</h2>
            <p className="mt-4 text-lg">{s.audience}</p>
          </section>
          <section aria-labelledby="deliver" className="mt-14">
            <h2 id="deliver" className="text-3xl">What you receive</h2>
            <ul className="mt-6 border-t border-line">
              {list(s.deliverables).map((d) => <li key={d} className="border-b border-line py-3 text-lg">{d}</li>)}
            </ul>
          </section>
          <section aria-labelledby="process" className="mt-14">
            <h2 id="process" className="text-3xl">How we work</h2>
            <ol className="mt-6 space-y-5">
              {list(s.process).map((step, i) => (
                <li key={step} className="grid grid-cols-[3rem_1fr] gap-2">
                  <span className="font-display text-3xl text-accent">{i + 1}</span>
                  <span className="pt-1 text-lg">{step}</span>
                </li>
              ))}
            </ol>
          </section>
          {s.body && <div className="prose-tv mt-14 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />}
        </div>
        <aside className="lg:col-span-4 lg:col-start-9" aria-labelledby="consult">
          <div className="border border-ink p-7">
            <h2 id="consult" className="text-2xl">Consultation and payment</h2>
            {formatPriceFrom(s.priceFrom, s.priceCurrency) && (
              <p className="mt-4"><span className="block font-display text-3xl">{formatPriceFrom(s.priceFrom, s.priceCurrency)}</span>{s.priceNote && <span className="text-muted">{s.priceNote}. </span>}<span className="text-muted">The final price follows a written scope.</span></p>
            )}
            <p className="mt-3">{s.paymentOptions}</p>
            {s.slug === "corporate-website-development" && (
              <Link href="/start-a-project/estimate" className="btn btn-primary mt-6 w-full">Get an instant estimate</Link>
            )}
            <Link href={`/start-a-project/detailed?type=${encodeURIComponent(s.name)}`} className={s.slug === "corporate-website-development" ? "btn btn-ghost mt-3 w-full" : "btn btn-primary mt-6 w-full"}>Request a quotation</Link>
            <Link href="/contact" className="btn btn-ghost mt-3 w-full">Ask a question first</Link>
          </div>
          <h2 className="mt-10 font-sans text-lg font-semibold">Other services</h2>
          <ul className="mt-3 space-y-2">{others.map((o) => <li key={o.slug}><Link href={`/services/${o.slug}`}>{o.name}</Link></li>)}</ul>
        </aside>
      </div>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Service", name: s.name, description: s.summary,
        provider: { "@id": `${SITE_URL}/#organization` }, areaServed: { "@type": "Country", name: "Ghana" }, url: `${SITE_URL}/services/${s.slug}`,
        ...(s.priceFrom ? { offers: { "@type": "Offer", priceCurrency: s.priceCurrency, priceSpecification: { "@type": "PriceSpecification", minPrice: s.priceFrom, priceCurrency: s.priceCurrency } } } : {}),
      }} />
    </article>
  );
}
