import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { BRAND, getSettings } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";

export const metadata = pageMetadata({
  title: "About Tech Vision GH Digital Solution",
  description: "Tech Vision GH is a Ghanaian technology company building software, digital businesses and accessible technology. Who we are, how we work and what we stand for.",
  path: "/about",
});

const PRINCIPLES = [
  ["Software engineering and digital transformation", "We build web, Android and Windows software that replaces paper, spreadsheets and guesswork."],
  ["Accessible technology and inclusive innovation", "Accessibility is part of how we design, code and test, not a plugin added at the end."],
  ["Business automation", "Orders, payments and reports should run themselves so people can focus on customers."],
  ["Digital entrepreneurship", "We run our own platforms, so we build for clients with an owner's eye on cost and return."],
  ["Research and product development", "We publish what we learn and label prototypes as prototypes."],
  ["Education and technology empowerment", "We teach computer, screen reader and digital business skills."],
  ["African innovation with global relevance", "Made in Ghana for local realities such as Mobile Money and low bandwidth, and useful anywhere."],
];

export default async function AboutPage() {
  const [s, counts] = await Promise.all([
    getSettings(),
    Promise.all([
      db.business.count({ where: { published: true } }),
      db.project.count({ where: { published: true, confidential: false } }),
      db.product.count({ where: { published: true } }),
    ]),
  ]);
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "About", path: "/about" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="About us" title="A Ghanaian technology company that builds, runs and teaches">
          {BRAND.statement}
        </PageIntro>
      </div>

      <div className="mt-20 grid gap-12 lg:grid-cols-12">
        <div className="prose-tv text-lg lg:col-span-7">
          <p>
            {BRAND.name} is registered in Ghana (business registration {s.contact.registration}) and based in Accra. We are not only a website
            studio. We operate our own digital businesses, publish free assistive technology, and build custom software for clients.
          </p>
          <p>
            That mix matters to clients. The payment flows, reseller tools and marketplace features we offer were first built and tested in our own
            platforms, such as <Link href="/ecosystem/netwave-store">Netwave Store</Link> and <Link href="/ecosystem/netwave-solution">Netwave Solution</Link>.
            Our accessibility work, led by a blind founder, means the software we deliver can be used by everyone.
          </p>
          <p>
            We make no claims we cannot show. Every project on this website links to the live product, its release notes or a case study, and anything
            still being built is labelled that way.
          </p>
        </div>
        <aside aria-label="At a glance" className="lg:col-span-4 lg:col-start-9">
          <dl className="grid gap-px border border-line bg-line">
            {[
              ["Platforms we operate", counts[0]],
              ["Published case studies", counts[1]],
              ["Software in our download centre", counts[2]],
            ].map(([k, v]) => (
              <div key={String(k)} className="bg-paper p-6">
                <dt className="text-muted">{k}</dt>
                <dd className="font-display text-5xl">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">Counts come straight from the records published on this website.</p>
        </aside>
      </div>

      <section aria-labelledby="principles" className="mt-16">
        <h2 id="principles" className="text-4xl">What we stand for</h2>
        <ol className="mt-10 border-t border-ink">
          {PRINCIPLES.map(([t, d], i) => (
            <li key={t} className="grid gap-3 border-b border-line py-6 md:grid-cols-[4rem_1fr_1.3fr]">
              <span className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="font-sans text-xl font-semibold">{t}</h3>
              <p className="text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-16 flex flex-wrap gap-4">
        <Link href="/about/founder" className="btn btn-primary">Meet the founder</Link>
        <Link href="/ecosystem" className="btn btn-ghost">See our ecosystem</Link>
      </div>
    </div>
  );
}
