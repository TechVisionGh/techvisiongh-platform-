import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { openKeys } from "@/lib/paylock/secrets";
import { agencyLive, siteState } from "@/lib/paylock/service";
import { AddSiteForm, ApiKeyForm, CompanySwitchForm, FeeForm, OwnerForm } from "@/components/paylock/Forms";
import { SiteTable } from "@/components/paylock/Views";
import { addSiteAction, issueKeyAction, recordFeeAction, setOwnerAction, toggleCompanyAction } from "../../../paylock-actions";

export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: `PayLock: ${(await params).slug}` };
}

export default async function Company({ params }: { params: Promise<{ slug: string }> }) {
  const s = await requireStaff();
  const admin = s.user.role === "ADMIN";
  const a = await db.paylockAgency.findUnique({
    where: { slug: (await params).slug },
    include: { sites: { include: { instalments: true }, orderBy: { createdAt: "desc" } }, subscriptions: { orderBy: { createdAt: "desc" }, take: 12 } },
  });
  if (!a) notFound();
  const owner = a.ownerUserId ? await db.user.findUnique({ where: { id: a.ownerUserId }, select: { email: true, name: true } }) : null;
  const live = agencyLive(a);
  const gateway = a.plan === "MANAGED" ? "Tech Vision GH's Bridge account" : openKeys(a.gatewaySecrets) ? `Their own ${a.gateway === "paystack" ? "Paystack" : "Bridge"} account, connected` : "Not connected yet: they add their keys in their dashboard";

  return (
    <div>
      <p><Link href="/admin/paylock" className="underline">PayLock</Link></p>
      <h1 className="mt-2 text-4xl">{a.name}</h1>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div><dt className="text-sm text-muted">Plan</dt><dd>{a.plan === "MANAGED" ? "Managed by Tech Vision GH" : `Own gateway, ${money(Number(a.monthlyFee), a.feeCurrency)} a month`}</dd></div>
        <div><dt className="text-sm text-muted">Service</dt><dd><strong>{live ? "Running" : "Paused, monthly fee not paid"}</strong>{a.plan === "OWN_GATEWAY" && <> · {a.paidUntil ? `paid to ${fmt(a.paidUntil)}` : "never paid"}</>}</dd></div>
        <div><dt className="text-sm text-muted">Money goes to</dt><dd>{gateway}</dd></div>
        <div><dt className="text-sm text-muted">API key</dt><dd>{a.apiKeyHint ? `Issued, ends in ${a.apiKeyHint}` : "None yet"}</dd></div>
        <div><dt className="text-sm text-muted">Dashboard account</dt><dd>{owner ? `${owner.name} (${owner.email})` : "Not linked"}</dd></div>
        <div><dt className="text-sm text-muted">Contact</dt><dd>{a.email}{a.phone && `, ${a.phone}`}{a.selfSignup && ` · signed up online${a.emailVerifiedAt ? ", email confirmed" : ", email not confirmed"}`}</dd></div>
        <div><dt className="text-sm text-muted">Notifications</dt><dd>{a.webhookUrl ? `Sent to ${(() => { try { return new URL(a.webhookUrl).host; } catch { return "an invalid address"; } })()}` : "Off"}</dd></div>
      </dl>

      <section aria-labelledby="sites" className="mt-12">
        <h2 id="sites" className="text-2xl">Websites</h2>
        <SiteTable caption={`Websites of ${a.name}`} base={`/admin/paylock/${a.slug}`} rows={a.sites.map((site) => ({ ...site, state: siteState({ ...site, agency: a }) }))} />
      </section>

      <section aria-labelledby="add" className="mt-14 max-w-2xl">
        <h2 id="add" className="text-2xl">Add a website</h2>
        <div className="mt-6"><AddSiteForm action={addSiteAction.bind(null, a.id)} today={new Date().toISOString().slice(0, 10)} /></div>
      </section>

      {admin && a.plan === "OWN_GATEWAY" && (
        <section aria-labelledby="fee" className="mt-14 max-w-xl">
          <h2 id="fee" className="text-2xl">Record a monthly fee</h2>
          <div className="mt-6"><FeeForm action={recordFeeAction.bind(null, a.id)} fee={String(Number(a.monthlyFee))} /></div>
          {a.subscriptions.length > 0 && (
            <div className="scroll-region mt-8" role="region" aria-label="Fees paid" tabIndex={0}>
              <table className="table">
                <caption>Fees paid</caption>
                <thead><tr><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Months</th><th scope="col">Paid to</th><th scope="col">Reference</th></tr></thead>
                <tbody>{a.subscriptions.map((f) => <tr key={f.id}><td>{fmt(f.createdAt)}</td><td>{money(Number(f.amount), a.feeCurrency)}</td><td>{f.months}</td><td>{fmt(f.coversTo)}</td><td>{f.method} {f.reference}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {admin && (
        <>
          <section aria-labelledby="owner" className="mt-14 max-w-xl">
            <h2 id="owner" className="text-2xl">Dashboard account</h2>
            <div className="mt-6"><OwnerForm action={setOwnerAction.bind(null, a.id)} current={owner?.email ?? ""} /></div>
          </section>
          <section aria-labelledby="switch" className="mt-14 max-w-xl">
            <h2 id="switch" className="text-2xl">Switch on or off</h2>
            <p className="mt-2">Switch a company off if it misuses PayLock. Its dashboard and API stop; its clients&apos; websites are never locked by this.</p>
            <div className="mt-6"><CompanySwitchForm action={toggleCompanyAction.bind(null, a.id)} active={a.active} /></div>
          </section>
          <section aria-labelledby="key" className="mt-14 max-w-xl">
            <h2 id="key" className="text-2xl">API key</h2>
            <p className="mt-2">For companies that connect their own systems. The key is shown once and stored only in a scrambled form.</p>
            <div className="mt-6"><ApiKeyForm action={issueKeyAction.bind(null, a.id)} askPassword={false} /></div>
          </section>
        </>
      )}
    </div>
  );
}
