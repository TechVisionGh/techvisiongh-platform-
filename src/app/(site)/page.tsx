import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { CALL_MESSAGE, capabilities, categoryLabel, formatBytes, formatDate, formatPriceFrom, gallery, list, ownershipLabel, whatsappLink } from "@/lib/content";
import { getSettings } from "@/lib/site";
import { latestDevelopments } from "@/lib/queries";
import { pageMetadata } from "@/lib/seo";
import { BrowserFrame, hostOf, srcSetFor } from "@/components/Shots";
import { ProductTabs, type TabItem } from "@/components/ProductTabs";
import { StatusTag } from "@/components/Status";
import { Testimonials } from "@/components/Testimonials";
import { formatGhs } from "@/lib/academy/money";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: "Software, accessible technology and digital businesses in Ghana",
    description:
      "Tech Vision GH builds software, digital businesses and assistive technology from Ghana: Kasa Screen Reader, Netwave Store, Netwave Solution, Netwave Gig Connect and custom systems for clients.",
    path: "/",
  });
}

export default async function HomePage() {
  const [settings, businesses, featured, services, products, latest, releaseCount, testimonials, courses] = await Promise.all([
    getSettings(),
    db.business.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.project.findMany({ where: { published: true, confidential: false }, orderBy: [{ featured: "desc" }, { sortOrder: "asc" }] }),
    db.service.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.product.findMany({
      where: { published: true },
      orderBy: { sortOrder: "asc" },
      include: { releases: { where: { approved: true, withdrawn: false }, orderBy: { publishedAt: "desc" }, take: 1 } },
    }),
    latestDevelopments(5),
    db.release.count({ where: { approved: true, withdrawn: false } }),
    db.testimonial.findMany({ where: { published: true, verified: true }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, role: true, quote: true } }),
    db.course.findMany({ where: { published: true, archived: false }, orderBy: [{ programmeOrder: "asc" }, { position: "asc" }], select: { id: true, slug: true, title: true, summary: true, pricePesewas: true, programmeOrder: true, _count: { select: { modules: true } } } }),
  ]);
  const callLink = whatsappLink(settings.contact.whatsapp, CALL_MESSAGE);
  const founder = settings.founder;
  // Case studies with real screenshots lead; Kasa and Chat Media Access have their own section below.
  const showcase = [...featured].sort((a, b) => Number(!!b.coverImage) - Number(!!a.coverImage)).slice(0, 4);
  const shotOf = (slug: string) => gallery(businesses.find((b) => b.slug === slug)?.gallery)[0] ?? null;
  const store = shotOf("netwave-store");
  const gig = shotOf("netwave-gig-connect");
  const solution = shotOf("netwave-solution");
  const goDrops = featured.find((p) => p.slug === "go-drops-logistics");
  const goDropsShot = goDrops?.published ? gallery(goDrops.gallery)[0] ?? null : null;
  const kasa = products.find((p) => p.slug === "kasa-screen-reader");
  const kasaRelease = kasa?.releases[0];
  const cma = products.find((p) => p.slug === "chat-media-access");

  const tabs: TabItem[] = businesses.map((b) => ({
    id: b.slug,
    name: b.name,
    tagline: b.tagline,
    description: b.description,
    status: b.statusLabel,
    ownership: ownershipLabel[b.ownership],
    shot: gallery(b.gallery)[0] ?? null,
    address: hostOf(b.websiteUrl),
    href: `/ecosystem/${b.slug}`,
    websiteUrl: b.websiteUrl,
    live: capabilities(b.capabilities).filter((c) => c.state === "live").map((c) => c.label),
    logoUrl: b.logoUrl,
  }));

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section aria-labelledby="hero-title" className="band-navy relative overflow-hidden" data-theme="dark">
        <div className="shell grid gap-10 pb-14 pt-12 md:pt-16 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14 lg:pb-20">
          <div>
            <p className="muted text-sm font-semibold uppercase tracking-[0.14em]">Tech Vision GH Digital Solution · Accra, Ghana</p>
            <h1 id="hero-title" className="mt-4 text-[clamp(2.2rem,4.6vw,3.6rem)] text-white">
              {settings.hero.headline}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-[#cfd6e6] md:text-xl">{settings.hero.copy}</p>
            <p className="mt-5 flex max-w-xl items-start gap-3 rounded-xl border border-[#46d6ee]/40 bg-white/5 p-4 text-[#e6faff]">
              <span aria-hidden="true" className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#46d6ee]" />
              <span>Built by a blind founder and tested with NVDA, JAWS and TalkBack. Accessibility is where we start, not an extra.</span>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/projects" className="btn btn-primary">Explore our projects</Link>
              <Link href="/start-a-project" className="btn border-white/50 text-white hover:bg-white hover:text-[#0a1630]">Start a project</Link>
              {callLink && <a href={callLink} rel="noopener noreferrer" className="btn-quiet self-center text-white underline">Book a free 15 minute call on WhatsApp</a>}
            </div>
            <ul className="mt-9 grid gap-3 sm:grid-cols-2" aria-label="Software you can use today">
              {kasa && (
                <li className="rounded-xl border border-white/15 p-4">
                  <Link href="/downloads/kasa-screen-reader" className="font-semibold text-white">Kasa Screen Reader</Link>
                  <p className="muted mt-1 text-sm">
                    Free for Windows{kasaRelease ? ` · version ${kasaRelease.version}, ${formatDate(kasaRelease.publishedAt)}` : ""}
                  </p>
                </li>
              )}
              {courses.length > 0 && (
                <li className="rounded-xl border border-white/15 p-4">
                  <Link href="/academy" className="font-semibold text-white">Tech Vision GH Academy</Link>
                  <p className="muted mt-1 text-sm">{courses.length} computer courses for screen reader users · certificates you can verify</p>
                </li>
              )}
              {cma && (
                <li className="rounded-xl border border-white/15 p-4">
                  <Link href="/downloads/chat-media-access" className="font-semibold text-white">Chat Media Access</Link>
                  <p className="muted mt-1 text-sm">WhatsApp add-on for NVDA{cma.storeListingUrl ? " · listed in the NVDA Add-on Store" : ""}</p>
                </li>
              )}
            </ul>
          </div>

          {/* Real interfaces. Hidden from assistive technology as a group because each image is described in the product showcase below. */}
          <div className="relative min-h-[18rem] lg:min-h-[30rem]">
            {store && (
              <figure className="relative z-10 m-0 lg:absolute lg:left-0 lg:top-6 lg:w-[82%]">
                <BrowserFrame shot={store} address="netwavestore.com" priority sizes="(min-width: 1024px) 42vw, 100vw" className="float-in" />
              </figure>
            )}
            {gig && (
              <div className="absolute right-0 top-0 z-0 hidden w-[52%] lg:block" aria-hidden="true">
                <BrowserFrame shot={{ ...gig, alt: "" }} address="gig.netwavesolution.net" sizes="25vw" className="opacity-95" />
              </div>
            )}
            {solution && (
              <div className="absolute bottom-0 right-2 z-20 hidden w-[46%] lg:block" aria-hidden="true">
                <BrowserFrame shot={{ ...solution, alt: "" }} address="netwavesolution.net" sizes="22vw" />
              </div>
            )}
            {goDropsShot && (
              <div className="absolute bottom-6 left-6 z-30 hidden w-[34%] xl:block" aria-hidden="true">
                <BrowserFrame shot={{ ...goDropsShot, alt: "" }} address="Go Drops Logistics" sizes="16vw" />
              </div>
            )}
            <p className="muted relative z-40 mt-4 text-xs lg:absolute lg:-bottom-8 lg:left-0">
              Real screens from Netwave Store, Netwave Gig Connect, Netwave Solution{goDropsShot ? " and Go Drops Logistics (client)" : ""}, captured December 2026.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- Evidence strip ---------- */}
      <section aria-label="At a glance" className="border-b border-line bg-surface">
        <dl className="shell grid grid-cols-2 gap-y-6 py-7 md:grid-cols-4">
          <div><dt className="text-sm text-muted">Platforms we build and run</dt><dd className="font-display text-3xl">{businesses.length}</dd></div>
          <div><dt className="text-sm text-muted">Case studies you can read</dt><dd className="font-display text-3xl">{featured.length}</dd></div>
          <div><dt className="text-sm text-muted">Software releases shipped</dt><dd className="font-display text-3xl">{releaseCount}</dd></div>
          <div><dt className="text-sm text-muted">Latest Kasa release</dt><dd className="font-display text-3xl">{kasaRelease ? kasaRelease.version : "None yet"}</dd></div>
        </dl>
      </section>

      {/* ---------- Academy ---------- */}
      {courses.length > 0 && (
        <section aria-labelledby="academy-title" className="py-16 md:py-20">
          <div className="shell">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">Tech Vision GH Academy</p>
                <h2 id="academy-title" className="mt-3 text-3xl md:text-4xl">Learn the computer with your screen reader</h2>
                <p className="mt-3 text-lg text-muted">Step-by-step courses for JAWS, NVDA and Narrator users, from Windows basics to Word, Excel, the web, Zoom and AI. Every lesson can be read aloud, and each course ends with a certificate. Financial aid is available.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/academy" className="btn btn-primary">All {courses.length} courses</Link>
                <Link href="/academy/join" className="btn btn-ghost">Create a free account</Link>
              </div>
            </div>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 6).map((c) => (
                <li key={c.id} className="card flex flex-col p-6">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Course {c.programmeOrder} · {c._count.modules} modules</p>
                  <h3 className="mt-2 font-sans text-xl font-semibold"><Link href={`/academy/courses/${c.slug}`}>{c.title}</Link></h3>
                  <p className="mt-2 flex-1 text-muted">{c.summary}</p>
                  <p className="mt-4 font-semibold">{formatGhs(c.pricePesewas)}</p>
                </li>
              ))}
            </ul>
            {courses.length > 6 && <p className="mt-6"><Link href="/academy" className="underline">See all {courses.length} courses, including {courses.slice(6, 9).map((c) => c.title).join(", ")} and more</Link></p>}
          </div>
        </section>
      )}

      {/* ---------- Product showcase ---------- */}
      <section aria-labelledby="ecosystem-title" className="band-graphite py-16 md:py-20" data-theme="dark">
        <div className="shell">
          <div className="max-w-3xl">
            <p className="muted text-sm font-semibold uppercase tracking-[0.14em]">Our ecosystem</p>
            <h2 id="ecosystem-title" className="mt-3 text-3xl text-white md:text-4xl">Platforms we build and run ourselves</h2>
            <p className="muted mt-3 text-lg">Choose a platform to see its real interface and what people can do with it today. Use the arrow keys to move between platforms.</p>
          </div>
          <div className="mt-10"><ProductTabs items={tabs} label="Tech Vision GH platforms" /></div>
          <p className="mt-8"><Link href="/apps" className="text-white underline">Browse every product by what you need</Link></p>
        </div>
      </section>

      {/* ---------- Case studies ---------- */}
      <section aria-labelledby="projects-title" className="py-16 md:py-20">
        <div className="shell">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">Case studies</p>
              <h2 id="projects-title" className="mt-3 text-3xl md:text-4xl">Work we can show you</h2>
            </div>
            <Link href="/projects" className="btn btn-ghost">All projects</Link>
          </div>
          <ul className="mt-10 grid gap-6 md:grid-cols-3">
            {showcase.map((p, i) => (
              <li key={p.id} className={`card overflow-hidden ${i === 0 ? "md:col-span-3 md:grid md:grid-cols-[1.3fr_1fr]" : ""}`}>
                {p.coverImage ? (
                  <img src={p.coverImage} srcSet={srcSetFor(p.coverImage)} sizes={i === 0 ? "(min-width: 768px) 55vw, 100vw" : "(min-width: 768px) 30vw, 100vw"}
                    alt={p.coverAlt} width={1280} height={800} loading="lazy" className="aspect-[16/10] w-full border-b border-line object-cover object-top md:border-b-0" />
                ) : (
                  <div className="flex aspect-[16/10] flex-col justify-end bg-[#0a1630] p-6 text-white" aria-hidden="true">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#9fb3ff]">{categoryLabel[p.category]}</span>
                    <span className="mt-2 font-display text-2xl">{list(p.technologies).slice(0, 3).join(" · ")}</span>
                  </div>
                )}
                <div className={i === 0 ? "p-6 md:p-10 md:self-center" : "p-6"}>
                  <div className="flex flex-wrap gap-2"><StatusTag status={p.status} /><span className="tag">{ownershipLabel[p.ownership]}</span></div>
                  <h3 className={`mt-4 ${i === 0 ? "text-3xl" : "text-xl"}`}><Link href={`/projects/${p.slug}`} className="no-underline hover:underline">{p.name}</Link></h3>
                  <p className="mt-2 text-muted">{p.summary}</p>
                  <p className="mt-4 font-mono text-xs text-muted">{list(p.technologies).slice(0, 4).join(" · ")}</p>
                  {p.websiteUrl && (
                    <p className="mt-5"><a href={p.websiteUrl} rel="noopener" className="inline-flex items-center gap-2 font-semibold">Try it live<span className="sr-only">: the {p.name} website</span><span aria-hidden="true">&#8599;</span></a></p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Testimonials items={testimonials} />

      {/* ---------- Accessibility ---------- */}
      <section aria-labelledby="a11y-title" className="band-navy py-16 md:py-20" data-theme="dark">
        <div className="shell grid gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="muted text-sm font-semibold uppercase tracking-[0.14em]">Accessibility and innovation</p>
            <h2 id="a11y-title" className="mt-3 text-3xl text-white md:text-4xl">Digital independence for blind and low-vision people</h2>
            <p className="mt-4 text-lg text-[#cfd6e6]">
              Our founder is blind. Kasa and Chat Media Access began as answers to barriers he met himself, and both are free.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {[
                ["Education", "Reading and writing on a computer without help."],
                ["Employment", "Office software, terminals and messaging that work with speech."],
                ["Entrepreneurship", "Running a shop or a studio online without being shut out."],
                ["Everyday life", "Letters, bills and family chats without a sighted helper."],
              ].map(([t, d]) => (
                <div key={t}><h3 className="font-sans text-base font-semibold text-white">{t}</h3><p className="muted mt-1">{d}</p></div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/free-accessibility-check" className="btn btn-primary">Get a free accessibility check</Link>
              <Link href="/accessibility-innovation" className="btn border-white/50 text-white hover:bg-white hover:text-[#0a1630]">Research and innovation lab</Link>
            </div>
          </div>
          <ul className="grid content-start gap-4">
            {products.filter((p) => p.distribution === "standalone").map((p) => {
              const r = p.releases[0];
              return (
                <li key={p.id} className="rounded-2xl border border-white/12 bg-white/5 p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="text-2xl"><Link href={`/downloads/${p.slug}`} className="text-white">{p.name}</Link></h3>
                    <span className="chip text-[#46d6ee]">{p.stage}</span>
                  </div>
                  <p className="muted mt-2">{p.summary}</p>
                  {r && (
                    <p className="mt-4 text-sm text-[#cfd6e6]">
                      Version {r.version} · {formatDate(r.publishedAt)}{r.assetSize ? ` · ${formatBytes(r.assetSize)}` : ""}{p.license ? ` · ${p.license} licence` : ""}
                    </p>
                  )}
                </li>
              );
            })}
            {products.filter((p) => p.distribution === "included").map((p) => (
              <li key={p.id} className="rounded-2xl border border-white/12 p-5">
                <h3 className="font-sans text-lg font-semibold"><Link href={`/downloads/${p.slug}`} className="text-white">{p.name}</Link></h3>
                <p className="muted mt-1 text-sm">Included with Kasa Screen Reader. {p.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Services ---------- */}
      <section aria-labelledby="services-title" className="shell py-16 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">Services</p>
            <h2 id="services-title" className="mt-3 text-3xl md:text-4xl">What we deliver for clients</h2>
            <p className="mt-4 text-lg text-muted">Written scope, fixed deliverables and payment by milestone, including instalment plans.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/services" className="btn btn-ghost">All {services.length} services</Link>
              <Link href="/instalments" className="btn-quiet">How instalments work</Link>
            </div>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
            {services.slice(0, 6).map((s) => (
              <li key={s.id} className="bg-surface p-6">
                <h3 className="font-sans text-lg font-semibold"><Link href={`/services/${s.slug}`}>{s.name}</Link></h3>
                <p className="mt-1 text-muted">{s.summary}</p>
                {formatPriceFrom(s.priceFrom, s.priceCurrency) && <p className="mt-3 font-semibold">{formatPriceFrom(s.priceFrom, s.priceCurrency)}</p>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Founder ---------- */}
      <section aria-labelledby="founder-title" className="border-y border-line bg-surface">
        <div className="shell grid gap-8 py-14 md:grid-cols-[14rem_1fr] md:items-center">
          {founder.portraitUrl ? (
            <img src={founder.portraitUrl} alt={founder.portraitAlt} width={448} height={560} className="aspect-[4/5] w-56 rounded-2xl object-cover" loading="lazy" />
          ) : (
            <div className="flex aspect-[4/5] w-40 items-end rounded-2xl bg-[#0a1630] p-5 md:w-56" aria-hidden="true">
              <span className="font-display text-5xl text-white">OVB</span>
            </div>
          )}
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">Founder</p>
            <h2 id="founder-title" className="mt-2 text-3xl md:text-4xl">{founder.name}</h2>
            <p className="mt-1 text-muted">Known as {[founder.knownAs, founder.alias].filter(Boolean).join(" and ")}</p>
            <p className="mt-4 max-w-3xl text-lg">{founder.shortBio}</p>
            <Link href="/about/founder" className="btn btn-ghost mt-6">Read the founder's profile</Link>
          </div>
        </div>
      </section>

      {/* ---------- Latest + consultation ---------- */}
      <section className="shell grid gap-12 py-16 md:py-20 lg:grid-cols-[1.2fr_1fr]">
        <div aria-labelledby="latest-title">
          <h2 id="latest-title" className="text-3xl md:text-4xl">Latest releases and publications</h2>
          <ul className="mt-8 border-t border-line">
            {latest.map((it) => (
              <li key={it.href} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[9rem_6rem_1fr] sm:items-baseline">
                <span className="text-sm text-muted"><time dateTime={it.date.toISOString()}>{formatDate(it.date)}</time></span>
                <span className="tag w-fit">{it.kind}</span>
                <Link href={it.href} className="font-semibold">{it.title}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div aria-labelledby="cta-title" className="band-navy rounded-3xl p-8 md:p-10" data-theme="dark">
          <h2 id="cta-title" className="text-3xl text-white">Have a project in mind?</h2>
          <p className="mt-3 text-[#cfd6e6]">Tell us in four quick questions, or book a free 15 minute call. You get a reference number straight away and a written reply.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/start-a-project" className="btn btn-primary">Start a project</Link>
            {callLink && (
              <a href={callLink} className="btn border-white/50 text-white hover:bg-white hover:text-[#0a1630]" rel="noopener noreferrer">Book a free call on WhatsApp</a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

