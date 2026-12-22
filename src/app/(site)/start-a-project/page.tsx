import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { QuickEnquiryForm } from "@/components/forms/QuickEnquiryForm";

export const metadata = pageMetadata({
  title: "Start a project",
  description: "Tell Tech Vision GH about your website, app or software project in four quick questions, and get a reference number and a reply within two working days.",
  path: "/start-a-project",
});

export default async function StartProjectPage() {
  const s = await getSettings();
  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Start a project", path: "/start-a-project" }]} />
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <PageIntro eyebrow="Project consultation" title="Start a project">
            Four questions. You get a reference number straight away, and we contact you to understand the rest.
          </PageIntro>
          <div className="mt-8 space-y-4 text-lg">
            <p className="card p-5"><strong>Want a price now?</strong> <Link href="/start-a-project/estimate" className="underline">Get an instant estimate</Link>: choose a Starter, Growth or Premium website package and extra features, see the total, and pick pay in full or 3 or 6 monthly payments.</p>
            <p>Already know exactly what you need? Use the <Link href="/start-a-project/detailed" className="underline">detailed project brief</Link> to give budget, timing, platforms and documents.</p>
            <p>Paying in parts? Read <Link href="/instalments" className="underline">how instalment plans work</Link>.</p>
            {s.contact.whatsapp && <p>Prefer to talk? <a href={`https://wa.me/${s.contact.whatsapp}`} className="underline" rel="noopener noreferrer">Message us on WhatsApp</a>.</p>}
          </div>
        </div>
        <div className="card p-6 md:p-8">
          <h2 className="mb-6 text-2xl">Quick project request</h2>
          <QuickEnquiryForm />
        </div>
      </div>
    </div>
  );
}
