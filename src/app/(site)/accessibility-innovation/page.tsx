import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { stageLabel } from "@/lib/content";
import { liveArticleWhere } from "@/lib/queries";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { KasaPreview } from "@/components/KasaPreview";
import { FeedbackForm } from "@/components/forms/FeedbackForm";

export const metadata = pageMetadata({
  title: "Accessibility and innovation lab",
  description: "Assistive technology and accessibility research from Tech Vision GH: Kasa Screen Reader, Kasa Assistant, Chat Media Access and research into accessible computing in Africa.",
  path: "/accessibility-innovation",
});

const STAGES = ["PRODUCTION", "PROTOTYPE", "FINDING", "PLANNED"] as const;

export default async function InnovationPage() {
  const [products, research] = await Promise.all([
    db.product.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    db.article.findMany({ where: { type: "RESEARCH", ...liveArticleWhere() }, orderBy: { publishAt: "desc" } }),
  ]);
  return (
    <div>
      <div className="shell py-14">
        <Breadcrumbs items={[{ name: "Accessibility and Innovation", path: "/accessibility-innovation" }]} />
        <div className="mt-10">
          <PageIntro eyebrow="Accessibility and innovation lab" title="Technology that blind and low-vision people can rely on">
            Our founder is blind, and this work comes from that lived experience. We build free tools, publish what we learn, and label every
            result honestly: production-ready, prototype, research finding or planned.
          </PageIntro>
        </div>
      </div>

      <section aria-labelledby="tools" className="bg-navy py-20 text-[#eef0f5]" data-theme="dark">
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 id="tools" className="text-4xl">Our assistive technology</h2>
            <ul className="mt-8 divide-y divide-[#26314a] border-y border-[#26314a]">
              {products.map((p) => (
                <li key={p.id} className="py-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link href={`/downloads/${p.slug}`} className="font-display text-2xl text-[#eef0f5]">{p.name}</Link>
                    <span className="tag !border-[#46d6ee] !text-[#46d6ee]">{p.stage}</span>
                  </div>
                  <p className="mt-1 text-[#a7afc2]">{p.summary}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-6"><KasaPreview /></div>
        </div>
      </section>

      <section aria-labelledby="research" className="shell py-20">
        <h2 id="research" className="text-4xl">Research publications</h2>
        <p className="mt-3 max-w-2xl text-lg text-muted">Grouped by how far each piece of work has progressed.</p>
        {STAGES.map((stage) => {
          const items = research.filter((r) => r.researchStage === stage);
          if (!items.length) return null;
          return (
            <div key={stage} className="mt-12">
              <h3 className="font-sans text-xl font-semibold">{stageLabel[stage]}</h3>
              <ul className="mt-4 grid gap-px border border-line bg-line md:grid-cols-2">
                {items.map((r) => (
                  <li key={r.id} className="bg-paper p-6">
                    <p className="font-mono text-xs uppercase tracking-wider text-muted">{r.category}</p>
                    <h4 className="mt-2 font-display text-2xl"><Link href={`/accessibility-innovation/research/${r.slug}`}>{r.title}</Link></h4>
                    <p className="mt-2 text-muted">{r.excerpt}</p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="take-part" className="border-t border-line bg-surface py-20">
        <div className="shell grid gap-14 lg:grid-cols-2">
          <div>
            <h2 id="take-part" className="text-3xl">Report an accessibility problem</h2>
            <p className="mt-3 text-muted">Tell us about software, websites or devices you cannot use with a screen reader or keyboard. Real problems shape our research.</p>
            <div className="mt-8"><FeedbackForm kind="ACCESSIBILITY_ISSUE" messageLabel="Describe the problem and the software involved" /></div>
          </div>
          <div>
            <h2 className="text-3xl">Join our testing programme</h2>
            <p className="mt-3 text-muted">Testers try beta releases of Kasa and our add-ons and tell us what works. We will email you when a test is open.</p>
            <div className="mt-8">
              <FeedbackForm kind="TESTER_SIGNUP" products={products.map((p) => p.name)} messageLabel="Your setup: screen reader, Windows version and what you use most" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
