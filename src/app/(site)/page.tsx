import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { capabilities, capabilityStateLabel, categoryLabel, formatDate, list, ownershipLabel } from "@/lib/content";
import { getSettings } from "@/lib/site";
import { latestDevelopments } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import { EcosystemMap } from "@/components/EcosystemMap";
import { KasaPreview } from "@/components/KasaPreview";
import { SectionHead } from "@/components/Section";
import { StatusTag } from "@/components/Status";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: "Tech Vision GH Digital Solutions | Software, accessible technology and digital businesses in Ghana",
    description:
      "Tech Vision GH builds software, digital businesses and assistive technology from Ghana: Kasa Screen Reader, Netwave Store, Netwave Solution and custom systems for clients.",
    path: "/",
  });
}

export default async function HomePage() {
  const [settings, businesses, featured, services, products, latest] = await Promise.all([
    getSettings(),
    db.business.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.project.findMany({ where: { published: true, featured: true }, orderBy: { sortOrder: "asc" }, take: 4 }),
    db.service.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.product.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    latestDevelopments(6),
  ]);
  const founder = settings.founder;
  const mapNodes = [
    ...businesses.map((b) => ({ name: b.name, ring: 1 as const })),
    ...products.filter((p) => !businesses.some((b) => b.name === p.name)).map((p) => ({ name: p.name, ring: 2 as const })),
  ];
  const keyServices = services.slice(0, 6);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section aria-labelledby="hero-title" className="blueprint relative overflow-hidden border-b border-line">
        <div className="shell grid gap-12 py-16 md:py-24 lg:grid-cols-12 lg:items-center">
          <div className="rise lg:col-span-7">
            <p className="eyebrow">Accra, Ghana · Software · Accessibility · Digital business</p>
            <h1 id="hero-title" className="mt-6 text-[clamp(2.8rem,7vw,6rem)] font-medium">
              {settings.hero.headline.replace(/\.$/, "")}<span className="text-accent">.</span>
            </h1>
            <p className="mt-8 max-w-2xl text-xl text-muted md:text-2xl md:leading-snug">{settings.hero.copy}</p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/projects" className="btn btn-primary">Explore our projects</Link>
              <Link href="/start-a-project" className="btn btn-ghost">Start a project</Link>
            </div>
          </div>
          <div className="flex justify-center lg:col-span-5">
            <EcosystemMap nodes={mapNodes} />
          </div>
        </div>
      </section>

      {/* ---------- Ecosystem ---------- */}
      <section aria-labelledby="ecosystem-title" className="shell py-24">
        <SectionHead index="01" eyebrow="Our ecosystem" title="Businesses and products we build and run" id="ecosystem-title">
          Tech Vision GH owns and operates these platforms. Open any of them to see what it does today and what is still being built.
        </SectionHead>
        <div className="mt-14 border-t border-ink">
          {businesses.map((b, i) => (
            <details key={b.id} name="ecosystem" className="group border-b border-line" open={i === 0}>
              <summary className="grid cursor-pointer list-none grid-cols-[3rem_1fr_auto] items-baseline gap-4 py-6 marker:hidden md:grid-cols-[4rem_1fr_1fr_auto] [&::-webkit-details-marker]:hidden">
                <span className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-display text-2xl md:text-3xl">{b.name}</span>
                <span className="hidden text-muted md:block">{b.tagline}</span>
                <span aria-hidden="true" className="font-mono text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <div className="grid gap-8 pb-10 md:grid-cols-[4rem_1fr_1fr]">
                <div className="hidden md:block" />
                <div>
                  <p className="text-lg">{b.description}</p>
                  <p className="mt-4 text-sm text-muted">{ownershipLabel[b.ownership]} · {b.category}</p>
                  <div className="mt-6 flex flex-wrap gap-4">
                    <Link href={`/ecosystem/${b.slug}`} className="btn btn-ghost">About {b.name}</Link>
                    {b.websiteUrl && <a href={b.websiteUrl} className="btn-quiet" rel="noopener">Visit {b.name}<span className="sr-only"> (opens the external website)</span></a>}
                  </div>
                </div>
                <ul className="grid content-start gap-2">
                  {capabilities(b.capabilities).map((c) => (
                    <li key={c.label} className="flex items-start justify-between gap-4 border-b border-line pb-2">
                      <span>{c.label}</span>
                      <span className={`tag shrink-0 ${c.state === "live" ? "tag-live" : "tag-dev"}`}>{capabilityStateLabel[c.state]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- Featured projects ---------- */}
      <section aria-labelledby="projects-title" className="border-y border-line bg-surface py-24">
        <div className="shell">
          <SectionHead index="02" eyebrow="Featured work" title="Case studies, not claims" id="projects-title">
            Each project page explains the problem, how we built it and its current status, with links you can check.
          </SectionHead>
          <ol className="mt-16 grid gap-20">
            {featured.map((p, i) => (
              <li key={p.id} className={`grid gap-10 lg:grid-cols-12 lg:items-start ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
                <div className="lg:col-span-5">
                  <div className="relative aspect-[4/3] overflow-hidden border border-line bg-paper">
                    {p.coverImage ? (
                      <img src={p.coverImage} alt={p.coverAlt} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="blueprint flex h-full flex-col justify-between p-6" aria-hidden="true">
                        <span className="font-mono text-sm text-muted">{categoryLabel[p.category]}</span>
                        <span className="font-display text-[clamp(3rem,7vw,5.5rem)] leading-none text-accent">{String(i + 1).padStart(2, "0")}</span>
                        <span className="font-mono text-xs text-muted">{list(p.technologies).slice(0, 4).join(" · ")}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-3"><StatusTag status={p.status} /><span className="tag">{ownershipLabel[p.ownership]}</span></div>
                  <h3 className="mt-4 text-3xl md:text-4xl"><Link href={`/projects/${p.slug}`} className="no-underline hover:underline">{p.name}</Link></h3>
                  <p className="mt-4 text-lg text-muted">{p.summary}</p>
                  <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                    {list(p.features).slice(0, 4).map((f) => <li key={f} className="border-l-2 border-accent pl-3">{f}</li>)}
                  </ul>
                  <Link href={`/projects/${p.slug}`} className="btn btn-ghost mt-8">Read the {p.name} case study</Link>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-16"><Link href="/projects" className="btn btn-primary">All projects</Link></p>
        </div>
      </section>

      {/* ---------- Accessibility innovation ---------- */}
      <section aria-labelledby="a11y-title" className="bg-navy py-24 text-[#eef0f5]" data-theme="dark">
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="eyebrow !text-[#a7afc2]"><span className="font-semibold text-[#eef0f5]">03</span>Accessibility and innovation</p>
            <h2 id="a11y-title" className="mt-4 text-4xl md:text-5xl">Digital independence for blind and low-vision people</h2>
            <p className="mt-6 text-lg text-[#c9cfdc]">
              Our founder is blind. The tools in this section began as answers to barriers he met himself, and are now free for anyone who needs them.
            </p>
            <ul className="mt-10 divide-y divide-[#26314a] border-y border-[#26314a]">
              {products.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-3 py-4">
                  <Link href={`/downloads/${p.slug}`} className="font-display text-2xl text-[#eef0f5]">{p.name}</Link>
                  <span className="tag !border-[#46d6ee] !text-[#46d6ee]">{p.stage}</span>
                  <p className="w-full text-[#a7afc2]">{p.summary}</p>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/accessibility-innovation" className="btn btn-primary">Research and innovation lab</Link>
              <Link href="/downloads" className="btn btn-ghost !border-[#eef0f5] !text-[#eef0f5] hover:!bg-[#eef0f5] hover:!text-[#070d1a]">Software downloads</Link>
            </div>
          </div>
          <div className="lg:col-span-6 lg:pt-16"><KasaPreview /></div>
        </div>
        <div className="shell mt-20 grid gap-8 border-t border-[#26314a] pt-12 md:grid-cols-4">
          {[
            ["Education", "Students who can read and write independently on a computer can follow the same curriculum as their classmates."],
            ["Employment", "Office software, terminals and messaging that work with a screen reader decide whether a blind person can take a job."],
            ["Entrepreneurship", "Running a shop, a reseller account or a studio online depends on apps that do not shut people out."],
            ["Everyday computing", "Paying bills, reading letters and talking with family should not need a sighted helper."],
          ].map(([t, d]) => (
            <div key={t}>
              <h3 className="font-sans text-lg font-semibold">{t}</h3>
              <p className="mt-2 text-[#a7afc2]">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Services ---------- */}
      <section aria-labelledby="services-title" className="shell py-24">
        <SectionHead index="04" eyebrow="Services" title="What we deliver for clients" id="services-title">
          Fixed deliverables, written scope and payment by milestone. {services.length} services in total.
        </SectionHead>
        <ul className="mt-14 grid border-l border-t border-line md:grid-cols-2 lg:grid-cols-3">
          {keyServices.map((s) => (
            <li key={s.id} className="border-b border-r border-line p-7">
              <h3 className="font-sans text-xl font-semibold"><Link href={`/services/${s.slug}`}>{s.name}</Link></h3>
              <p className="mt-2 text-muted">{s.summary}</p>
              <p className="mt-5 font-mono text-xs uppercase tracking-wider text-muted">Includes</p>
              <ul className="mt-2 space-y-1 text-sm">
                {list(s.deliverables).slice(0, 3).map((d) => <li key={d}>— {d}</li>)}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-10"><Link href="/services" className="btn btn-ghost">All {services.length} services</Link></p>
      </section>

      {/* ---------- Founder ---------- */}
      <section aria-labelledby="founder-title" className="border-y border-line bg-surface">
        <div className="shell grid gap-12 py-24 md:grid-cols-12 md:items-center">
          <div className="md:col-span-4">
            {founder.portraitUrl ? (
              <img src={founder.portraitUrl} alt={founder.portraitAlt} className="aspect-[4/5] w-full object-cover" loading="lazy" />
            ) : (
              <div className="blueprint flex aspect-[4/5] items-end bg-paper p-6" aria-hidden="true">
                <span className="font-display text-8xl leading-none">OVB</span>
              </div>
            )}
          </div>
          <div className="md:col-span-7 md:col-start-6">
            <p className="eyebrow"><span className="font-semibold text-ink">05</span>Founder</p>
            <h2 id="founder-title" className="mt-4 text-4xl md:text-5xl">{founder.name}</h2>
            <p className="mt-2 font-mono text-sm text-muted">Also known as {founder.alias}</p>
            <p className="mt-6 text-xl">{founder.shortBio}</p>
            <Link href="/about/founder" className="btn btn-ghost mt-8">Read the founder's profile</Link>
          </div>
        </div>
      </section>

      {/* ---------- Latest ---------- */}
      <section aria-labelledby="latest-title" className="shell py-24">
        <SectionHead index="06" eyebrow="Latest developments" title="Releases and publications" id="latest-title" />
        <ul className="mt-12 border-t border-ink">
          {latest.map((it) => (
            <li key={it.href} className="grid gap-2 border-b border-line py-5 md:grid-cols-[10rem_8rem_1fr] md:items-baseline">
              <span className="font-mono text-sm text-muted"><time dateTime={it.date.toISOString()}>{formatDate(it.date)}</time></span>
              <span className="tag w-fit">{it.kind}</span>
              <Link href={it.href} className="font-display text-xl md:text-2xl">{it.title}</Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Consultation ---------- */}
      <section aria-labelledby="cta-title" className="shell">
        <div className="grid gap-10 bg-accent p-10 text-accent-ink md:grid-cols-12 md:p-16">
          <div className="md:col-span-8">
            <h2 id="cta-title" className="text-4xl md:text-6xl">Have a project in mind?</h2>
            <p className="mt-5 max-w-2xl text-xl">
              Tell us what you need. You get a reference number straight away and a written reply. Instalment plans by milestone are available.
            </p>
          </div>
          <div className="flex flex-col justify-end gap-4 md:col-span-4">
            <Link href="/start-a-project" className="btn bg-[var(--accent-ink)] text-[var(--accent)] hover:opacity-90">Start a project</Link>
            {settings.contact.whatsapp && (
              <a href={`https://wa.me/${settings.contact.whatsapp}`} className="btn border-[var(--accent-ink)]" rel="noopener noreferrer">Chat on WhatsApp</a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
