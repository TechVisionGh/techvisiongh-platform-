import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { EstimateForm, type EstimateService } from "@/components/forms/EstimateForm";

export const metadata = pageMetadata({
  title: "Instant project estimate",
  description: "Choose your project type and features to see an estimated price in Ghana cedis, then pay in full or over 3 or 6 months. Tech Vision GH confirms the final price in writing.",
  path: "/start-a-project/estimate",
});

export default async function EstimatePage() {
  const rows = await db.service
    .findMany({ where: { published: true, priceFrom: { gt: 0 }, priceCurrency: "GHS" }, orderBy: { sortOrder: "asc" } })
    .catch(() => []);
  const services: EstimateService[] = rows.map((s) => ({ slug: s.slug, name: s.name, priceFrom: s.priceFrom ?? 0, note: s.priceNote }));
  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Start a project", path: "/start-a-project" }, { name: "Instant estimate", path: "/start-a-project/estimate" }]} />
      <div className="mt-8">
        <PageIntro eyebrow="Instant estimate" title="See what your project could cost">
          Choose a project type and the features you need. The total and payment schedule update as you go. Nothing is payable until you accept a written quotation.
        </PageIntro>
        <p className="mt-4 text-lg">Prefer to just describe it? <Link href="/start-a-project" className="underline">Send a quick project request</Link> instead.</p>
      </div>
      <div className="mt-10">
        <EstimateForm services={services} />
      </div>
    </div>
  );
}
