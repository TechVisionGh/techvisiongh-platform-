import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { EnquiryForm } from "@/components/forms/EnquiryForm";

export const metadata = pageMetadata({
  title: "Detailed project brief",
  description: "Describe your website, app or software project and get a reference number and a written reply from Tech Vision GH. Prices in Ghana cedis or your currency, with instalment options.",
  path: "/start-a-project/detailed",
});

export default async function StartProjectPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [s, sp] = await Promise.all([getSettings(), searchParams]);
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Start a project", path: "/start-a-project" }, { name: "Detailed brief", path: "/start-a-project/detailed" }]} />
      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <PageIntro eyebrow="Project consultation" title="Detailed project brief" />
          <div className="mt-8 space-y-4 text-lg text-muted">
            <p>For people who already know their requirements. Three sections; only fields marked required are needed. Your answers are saved on this device as you type, so you can come back later.</p>
            <p>Prefer something shorter? Use the <a href="/start-a-project" className="underline">four-question form</a>.</p>
            <p>You receive a reference number as soon as you send the form. We reply by email with questions or a proposal, and a quotation only once we understand the scope.</p>
            <p>Prefer to talk? {s.contact.whatsapp ? <a href={`https://wa.me/${s.contact.whatsapp}`} className="underline" rel="noopener noreferrer">Message us on WhatsApp</a> : "Use the contact page"}.</p>
          </div>
        </div>
        <div className="lg:col-span-8">
          <EnquiryForm currencies={s.currencies} initialType={(sp.type ?? "").slice(0, 120)} />
        </div>
      </div>
    </div>
  );
}
