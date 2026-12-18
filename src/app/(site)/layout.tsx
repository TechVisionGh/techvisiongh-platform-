import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PageBeacon } from "@/components/PageBeacon";
import { RouteFocus } from "@/components/RouteFocus";
import { JsonLd } from "@/components/JsonLd";
import { getSettings } from "@/lib/site";
import { organizationLd, websiteLd } from "@/lib/seo";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <PageBeacon />
      <RouteFocus />
      <JsonLd data={[organizationLd(s.contact, s.social.map((x) => x.url)), websiteLd()]} />
    </>
  );
}
