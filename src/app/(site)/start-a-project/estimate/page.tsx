import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { EstimateForm } from "@/components/forms/EstimateForm";

export const metadata = pageMetadata({
  title: "Instant project estimate",
  description: "Choose a Starter, Growth or Premium website package and extra features to see an estimated price in Ghana cedis, then pay in full or over 3 or 6 months. Tech Vision GH confirms the final price in writing.",
  path: "/start-a-project/estimate",
});

export default function EstimatePage() {
  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Start a project", path: "/start-a-project" }, { name: "Instant estimate", path: "/start-a-project/estimate" }]} />
      <div className="mt-8">
        <PageIntro eyebrow="Instant estimate" title="See what your website could cost">
          Choose a website package and the features you need. The total and payment schedule update as you go. Nothing is payable until you accept a written quotation.
        </PageIntro>
        <p className="mt-4 text-lg">Prefer to just describe it? <Link href="/start-a-project" className="underline">Send a quick project request</Link> instead.</p>
      </div>
      <div className="mt-10">
        <EstimateForm />
      </div>
    </div>
  );
}
