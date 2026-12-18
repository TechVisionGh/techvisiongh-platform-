import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { siteState } from "@/lib/paylock/service";
import { ManualPaymentForm, SiteSettingsForm } from "@/components/paylock/Forms";
import { SiteDetail } from "@/components/paylock/Views";
import { manualPaymentAction, siteSettingsAction } from "../../../../paylock-actions";

export const dynamic = "force-dynamic";

export default async function AdminSite({ params }: { params: Promise<{ slug: string; siteKey: string }> }) {
  const s = await requireStaff();
  const { slug, siteKey } = await params;
  const site = await db.paylockSite.findFirst({
    where: { siteKey, agency: { slug } },
    include: { agency: true, instalments: { orderBy: { dueAt: "asc" } }, payments: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!site) notFound();
  const state = siteState(site);
  return (
    <div>
      <p><Link href="/admin/paylock" className="underline">PayLock</Link> / <Link href={`/admin/paylock/${slug}`} className="underline">{site.agency.name}</Link></p>
      <h1 className="mt-2 text-4xl">{site.name}</h1>
      <p className="mt-2">{site.clientName} · {site.domain}</p>
      <SiteDetail site={site} state={state} />
      <section aria-labelledby="set" className="mt-14 max-w-xl">
        <h2 id="set" className="text-2xl">Settings</h2>
        <div className="mt-6"><SiteSettingsForm action={siteSettingsAction.bind(null, site.agencyId, site.siteKey)} d={{ override: site.override, graceDays: site.graceDays, warnDays: site.warnDays, clientEmail: site.clientEmail, clientPhone: site.clientPhone }} /></div>
      </section>
      {s.user.role === "ADMIN" && (
        <section aria-labelledby="man" className="mt-14 max-w-xl">
          <h2 id="man" className="text-2xl">Record a payment received another way</h2>
          <div className="mt-6"><ManualPaymentForm action={manualPaymentAction.bind(null, site.agencyId, site.siteKey)} /></div>
        </section>
      )}
    </div>
  );
}
