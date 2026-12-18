import { redirect } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { SITE_URL } from "@/lib/site";
import { openKeys } from "@/lib/paylock/secrets";
import { agencyLive, siteState } from "@/lib/paylock/service";
import { AddSiteForm, ApiKeyForm, GatewayForm } from "@/components/paylock/Forms";
import { SiteTable } from "@/components/paylock/Views";
import { companyAddSite, companyNewApiKey, companySaveGateway } from "../../paylock-actions";

export const metadata = { title: "PayLock" };
export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function CompanyDashboard() {
  const s = await requireClient();
  const a = await db.paylockAgency.findFirst({ where: { ownerUserId: s.userId }, include: { sites: { include: { instalments: true }, orderBy: { createdAt: "desc" } } } });
  if (!a) redirect("/portal");
  const live = agencyLive(a);
  const connected = a.plan === "MANAGED" || !!openKeys(a.gatewaySecrets);

  return (
    <div>
      <h1 className="text-4xl">PayLock for {a.name}</h1>
      <p className="mt-2">New to PayLock? Read the <a href="/paylock-guide" className="underline">PayLock guide</a>.</p>
      {!live && (
        <div role="alert" className="mt-6 border-2 border-danger p-4">
          <p className="font-semibold">Your PayLock subscription has lapsed.</p>
          <p>Your clients&apos; websites stay online, but changes and the API are paused. Contact Tech Vision GH to pay the monthly fee of {money(Number(a.monthlyFee), a.feeCurrency)}.</p>
        </div>
      )}
      {live && !connected && (
        <div role="alert" className="mt-6 border-2 border-danger p-4">
          <p className="font-semibold">Connect your payment gateway.</p>
          <p>Your clients cannot pay online until you add your Bridge or Paystack keys below.</p>
        </div>
      )}
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        <div><dt className="text-sm text-muted">Plan</dt><dd>{a.plan === "MANAGED" ? "Managed by Tech Vision GH" : `${money(Number(a.monthlyFee), a.feeCurrency)} a month`}</dd></div>
        {a.plan === "OWN_GATEWAY" && <div><dt className="text-sm text-muted">Paid up to</dt><dd>{a.paidUntil ? fmt(a.paidUntil) : "Not yet paid"}</dd></div>}
        <div><dt className="text-sm text-muted">Payments go to</dt><dd>{a.plan === "MANAGED" ? "Tech Vision GH" : connected ? `Your ${a.gateway === "paystack" ? "Paystack" : "Bridge"} account` : "Not connected"}</dd></div>
      </dl>

      <section aria-labelledby="sites" className="mt-12">
        <h2 id="sites" className="text-2xl">Your clients&apos; websites</h2>
        <SiteTable caption="Your clients' websites" base="/portal/paylock" rows={a.sites.map((site) => ({ ...site, state: siteState({ ...site, agency: a }) }))} />
      </section>

      {live && (
        <section aria-labelledby="add" className="mt-14 max-w-2xl">
          <h2 id="add" className="text-2xl">Add a client website</h2>
          <div className="mt-6"><AddSiteForm action={companyAddSite} today={new Date().toISOString().slice(0, 10)} /></div>
        </section>
      )}

      {live && a.plan === "OWN_GATEWAY" && (
        <section aria-labelledby="gw" className="mt-14 max-w-xl">
          <h2 id="gw" className="text-2xl">Your payment gateway</h2>
          <p className="mt-2">Your clients pay straight into your own account. Keys are stored encrypted and never shown again. Saving new keys replaces the old ones.</p>
          <p className="mt-2">In your gateway&apos;s settings, set the callback or webhook address to <code className="break-all">{`${SITE_URL}/api/paylock/webhook/${a.gateway === "paystack" ? "paystack" : "bridge"}`}</code></p>
          <div className="mt-6"><GatewayForm action={companySaveGateway} current={a.gateway} /></div>
        </section>
      )}

      {live && (
        <section aria-labelledby="api" className="mt-14 max-w-xl">
          <h2 id="api" className="text-2xl">API key</h2>
          <p className="mt-2">Only needed if your own systems add websites or read their status. {a.apiKeyHint ? `Your current key ends in ${a.apiKeyHint}.` : "You have no key yet."}</p>
          <div className="mt-6"><ApiKeyForm action={companyNewApiKey} askPassword /></div>
        </section>
      )}
    </div>
  );
}
