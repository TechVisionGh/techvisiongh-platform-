import Link from "next/link";
import { BRAND, getSettings } from "@/lib/site";
import { NewsletterForm } from "./forms/NewsletterForm";

export async function SiteFooter() {
  const s = await getSettings();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 print:hidden bg-navy text-[#eef0f5]" data-theme="dark">
      <div className="shell grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="font-display text-3xl leading-tight">{BRAND.tagline}</p>
          <p className="mt-4 max-w-md text-[#a7afc2]">{BRAND.statement}</p>
          {s.newsletterEnabled && <div className="mt-8"><NewsletterForm /></div>}
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 md:col-span-4">
          <div>
            <h2 className="eyebrow mb-3 !text-[#a7afc2]">Company</h2>
            <ul className="space-y-2">
              <li><Link href="/about">About</Link></li>
              <li><Link href="/about/founder">Founder</Link></li>
              <li><Link href="/ecosystem">Ecosystem</Link></li>
              <li><Link href="/projects">Projects</Link></li>
              <li><Link href="/services">Services</Link></li>
              <li><Link href="/apps">Product directory</Link></li>
              <li><Link href="/instalments">Instalment plans</Link></li>
              <li><Link href="/free-accessibility-check">Free accessibility check</Link></li>
              <li><Link href="/paylock-guide">PayLock for web companies</Link></li>
              <li><Link href="/search">Search</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="eyebrow mb-3 !text-[#a7afc2]">Trust</h2>
            <ul className="space-y-2">
              <li><Link href="/accessibility-statement">Accessibility statement</Link></li>
              <li><Link href="/privacy">Privacy policy</Link></li>
              <li><Link href="/terms">Terms of service</Link></li>
              <li><Link href="/security">Vulnerability disclosure</Link></li>
              <li><Link href="/support-policy">Support policy</Link></li>
              <li><Link href="/portal">Client portal</Link></li>
              <li><Link href="/share-your-experience">Share your experience</Link></li>
            </ul>
          </div>
        </nav>
        <div className="md:col-span-3">
          <h2 className="eyebrow mb-3 !text-[#a7afc2]">Reach us</h2>
          <address className="space-y-2 not-italic">
            <p>{s.contact.address}</p>
            {s.contact.email && <p><a href={`mailto:${s.contact.email}`}>{s.contact.email}</a></p>}
            {s.contact.phone && <p><a href={`tel:${s.contact.phone.replace(/\s/g, "")}`}>{s.contact.phone}</a></p>}
            {s.contact.whatsapp && <p><a href={`https://wa.me/${s.contact.whatsapp}`} rel="noopener noreferrer">WhatsApp +{s.contact.whatsapp}</a></p>}
          </address>
          {s.social.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-4" aria-label="Social profiles">
              {s.social.map((x) => <li key={x.url}><a href={x.url} rel="noopener noreferrer me">{x.label}</a></li>)}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-[#26314a]">
        <div className="shell flex flex-wrap justify-between gap-4 py-6 text-sm text-[#a7afc2]">
          <p>© {year} {BRAND.name}. Business registration {s.contact.registration}.</p>
          <p>Built in Ghana, with accessibility designed in from the start.</p>
        </div>
      </div>
    </footer>
  );
}
