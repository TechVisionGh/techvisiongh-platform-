import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { FeedbackForm } from "@/components/forms/FeedbackForm";

export const metadata = pageMetadata({
  title: "Contact Tech Vision GH",
  description: "Contact Tech Vision GH Digital Solutions in Accra, Ghana by WhatsApp, email or the contact form. For new projects, use the project request form.",
  path: "/contact",
});

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Contact", path: "/contact" }]} />
      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <PageIntro eyebrow="Contact" title="Talk to us">
            For a new website, app or system, the <Link href="/start-a-project" className="underline">project request form</Link> gets you a reference number straight away.
          </PageIntro>
          <dl className="mt-12 space-y-6 text-lg">
            {s.contact.whatsapp && <div><dt className="text-sm text-muted">WhatsApp</dt><dd><a href={`https://wa.me/${s.contact.whatsapp}`} rel="noopener noreferrer" className="underline">+{s.contact.whatsapp}</a></dd></div>}
            {s.contact.email && <div><dt className="text-sm text-muted">Email</dt><dd><a href={`mailto:${s.contact.email}`} className="underline">{s.contact.email}</a></dd></div>}
            {s.contact.phone && <div><dt className="text-sm text-muted">Phone</dt><dd><a href={`tel:${s.contact.phone.replace(/\s/g, "")}`} className="underline">{s.contact.phone}</a></dd></div>}
            <div><dt className="text-sm text-muted">Address</dt><dd><address className="not-italic">{s.contact.address}</address></dd></div>
            <div><dt className="text-sm text-muted">Business registration</dt><dd>{s.contact.registration}</dd></div>
          </dl>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <h2 className="text-3xl">Send a message</h2>
          <div className="mt-6"><FeedbackForm kind="CONTACT" /></div>
        </div>
      </div>
    </div>
  );
}
