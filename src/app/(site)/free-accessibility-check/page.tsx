import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { whatsappLink } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { AccessibilityCheckForm } from "@/components/forms/AccessibilityCheckForm";

export const metadata = pageMetadata({
  title: "Free website accessibility check in Ghana",
  description: "Get a free accessibility check of your website, done by a blind developer with NVDA, JAWS, TalkBack and the keyboard. You receive a short written summary of what blocks customers.",
  path: "/free-accessibility-check",
});

const CHECKS = [
  ["Screen readers", "We try your main pages with NVDA, JAWS and TalkBack, the way blind customers really use them."],
  ["Keyboard only", "Can someone reach every link, menu and button, and see where they are, without a mouse?"],
  ["Forms and checkout", "Do sign up, contact and payment forms say what each box is for and explain errors clearly?"],
  ["Reading and contrast", "Is text big enough, clear enough and readable when zoomed, for people with low vision?"],
];

export default async function FreeAccessibilityCheckPage() {
  const s = await getSettings();
  const wa = whatsappLink(s.contact.whatsapp, "Hello Tech Vision GH, I would like a free accessibility check of my website.");
  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Free accessibility check", path: "/free-accessibility-check" }]} />
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <PageIntro eyebrow="Free for businesses and schools" title="Free accessibility check of your website">
            Our founder is blind and uses a screen reader every day. He will test your site the way blind and low-vision customers do, then send you a plain summary of what stops them.
          </PageIntro>
          <h2 className="mt-12 text-2xl">What we check</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            {CHECKS.map(([t, d]) => (
              <div key={t} className="rounded-xl border border-line p-5">
                <dt className="font-semibold">{t}</dt>
                <dd className="mt-1 text-muted">{d}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-12 text-2xl">What you get</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-lg">
            <li>A short written summary of the biggest problems, in plain language.</li>
            <li>What each problem costs you, such as customers who cannot finish an order.</li>
            <li>The order we would fix them in. There is no obligation to hire us.</li>
          </ul>
          <p className="mt-8 text-lg">
            Want the full picture? Our <Link href="/services" className="underline">accessibility engineering service</Link> covers a complete audit against WCAG 2.2 AA and the fixes. See how we test our own work in the <Link href="/accessibility-statement" className="underline">accessibility statement</Link>.
          </p>
        </div>
        <div className="card self-start p-6 md:p-8">
          <h2 className="mb-6 text-2xl">Request your free check</h2>
          <AccessibilityCheckForm />
          {wa && <p className="mt-6 text-muted">Prefer WhatsApp? <a href={wa} className="underline" rel="noopener noreferrer">Ask for a check on WhatsApp</a>.</p>}
        </div>
      </div>
    </div>
  );
}
