import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompanyPage } from "@/lib/paylock/company";
import { db } from "@/lib/db";
import { agencyLive, siteState } from "@/lib/paylock/service";
import { ManualPaymentForm, SiteSettingsForm } from "@/components/paylock/Forms";
import { SiteDetail } from "@/components/paylock/Views";
import { companyManualPayment, companySiteSettings } from "../../../paylock-actions";

export const dynamic = "force-dynamic";

export default async function CompanySite({ params }: { params: Promise<{ siteKey: string }> }) {
  const { s } = await requireCompanyPage();
  const { siteKey } = await params;
  // Only a site of the company this account runs.
  const site = await db.paylockSite.findFirst({
    where: { siteKey, agency: { ownerUserId: s.userId } },
    include: { agency: true, instalments: { orderBy: { dueAt: "asc" } }, payments: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!site) notFound();
  const live = agencyLive(site.agency);
  return (
    <div>
      <p><Link href="/portal/paylock" className="underline">PayLock</Link></p>
      <h1 className="mt-2 text-4xl">{site.name}</h1>
      <p className="mt-2">{site.clientName} · {site.domain}</p>
      <SiteDetail site={site} state={siteState(site)} />
      {live && (
        <>
          <section aria-labelledby="set" className="mt-14 max-w-xl">
            <h2 id="set" className="text-2xl">Settings</h2>
            <div className="mt-6"><SiteSettingsForm action={companySiteSettings.bind(null, site.siteKey)} d={{ override: site.override, graceDays: site.graceDays, warnDays: site.warnDays, clientEmail: site.clientEmail, clientPhone: site.clientPhone }} /></div>
          </section>
          <section aria-labelledby="man" className="mt-14 max-w-xl">
            <h2 id="man" className="text-2xl">Record a payment received another way</h2>
            <div className="mt-6"><ManualPaymentForm action={companyManualPayment.bind(null, site.siteKey)} /></div>
          </section>
        </>
      )}
    </div>
  );
}
