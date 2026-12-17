import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { EnquiryForm } from "@/components/forms/EnquiryForm";

export const metadata = pageMetadata({
  title: "Start a project: request a quotation",
  description: "Describe your website, app or software project and get a reference number and a written reply from Tech Vision GH. Prices in Ghana cedis or your currency, with instalment options.",
  path: "/start-a-project",
});

export default async function StartProjectPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [s, sp] = await Promise.all([getSettings(), searchParams]);
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Start a project", path: "/start-a-project" }]} />
      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <PageIntro eyebrow="Project consultation" title="Start a project" />
          <div className="mt-8 space-y-4 text-lg text-muted">
            <p>Three short sections. Only the fields marked as required are needed; the rest help us give a better first answer.</p>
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
