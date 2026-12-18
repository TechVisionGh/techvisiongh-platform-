import Link from "next/link";
import { money } from "@/lib/portal";
import { SITE_URL } from "@/lib/site";
import { isLate, type LockResult } from "@/lib/paylock/state";
import { privatePayUrl } from "@/lib/paylock/service";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const STATE_WORDS: Record<LockResult["state"], string> = { ok: "Online", warn: "Payment late, warning showing", locked: "Paused" };

type Row = { siteKey: string; name: string; domain: string; clientName: string; currency: string; state: LockResult; codeMissingSince?: Date | null; firstSeenAt?: Date | null };

/** The websites of one company. State is written in words, never colour alone. */
export function SiteTable({ rows, base, caption }: { rows: Row[]; base: string; caption: string }) {
  if (rows.length === 0) return <p className="mt-4">No websites yet.</p>;
  return (
    <div className="scroll-region mt-4" role="region" aria-label={caption} tabIndex={0}>
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Website</th><th scope="col">Client</th><th scope="col">Status</th><th scope="col">Due now</th><th scope="col">Balance</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.siteKey}>
              <th scope="row" className="!font-sans !text-base !normal-case !tracking-normal !text-ink">
                <Link href={`${base}/${r.siteKey}`} className="underline">{r.name}</Link>
                <span className="block text-sm text-muted">{r.domain}</span>
              </th>
              <td>{r.clientName}</td>
              <td>
                <strong>{STATE_WORDS[r.state.state]}</strong>{r.state.locksAt && <span className="block text-sm">Pauses {fmt(r.state.locksAt)}</span>}
                {r.codeMissingSince ? <span className="block font-semibold text-danger">Code removed since {fmt(r.codeMissingSince)}</span> : r.firstSeenAt === null ? <span className="block text-sm">Code not seen on the website yet</span> : null}
              </td>
              <td>{money(r.state.overdueAmount, r.currency)}</td>
              <td>{money(r.state.balance, r.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Detail = {
  firstSeenAt?: Date | null; lastSeenAt?: Date | null; codeMissingSince?: Date | null; codeCheckedAt?: Date | null;
  siteKey: string; name: string; domain: string; clientName: string; currency: string; credit: unknown;
  instalments: { id: string; label: string; amount: unknown; dueAt: Date; paidAt: Date | null }[];
  payments: { providerRef: string; amount: unknown; provider: string; status: string; createdAt: Date }[];
};

const PROVIDER_WORDS: Record<string, string> = { bridge: "Bridge", paystack: "Paystack", manual: "Recorded by hand", test: "Test" };
const STATUS_WORDS: Record<string, string> = { succeeded: "Received", pending: "Waiting", failed: "Not completed" };

/** Status, the code for the website, the schedule and the payments of one site. */
export function SiteDetail({ site, state }: { site: Detail; state: LockResult }) {
  const snippet = `<script src="${SITE_URL}/api/paylock/lock.js" data-key="${site.siteKey}" defer></script>`;
  return (
    <>
      <section aria-labelledby="st" className="card mt-6 p-6">
        <h2 id="st" className="text-2xl">{STATE_WORDS[state.state]}</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div><dt className="text-sm text-muted">Due now</dt><dd className="text-xl">{money(state.overdueAmount, site.currency)}</dd></div>
          <div><dt className="text-sm text-muted">Remaining balance</dt><dd className="text-xl">{money(state.balance, site.currency)}</dd></div>
          <div><dt className="text-sm text-muted">{state.locksAt ? "Pauses on" : "Next instalment"}</dt><dd className="text-xl">{state.locksAt ? fmt(state.locksAt) : state.nextDue ? `${money(state.nextDue.amount, site.currency)} on ${fmt(state.nextDue.dueAt)}` : "None"}</dd></div>
        </dl>
        {Number(site.credit) > 0 && <p className="mt-4">Part payment held towards the next instalment: {money(Number(site.credit), site.currency)}</p>}
        <p className="mt-4 break-all">Client payment page (private link, send it only to the client): <a href={privatePayUrl(SITE_URL, site.siteKey)} className="underline">{privatePayUrl(SITE_URL, site.siteKey)}</a></p>
      </section>

      {site.codeMissingSince && (
        <div role="alert" className="mt-6 border-2 border-danger p-4">
          <p className="font-semibold">The PayLock code was removed from {site.domain}.</p>
          <p>The daily check on {fmt(site.codeMissingSince)} could not find it. Put the line below back on the website. If the client removed it, take the website offline at the hosting and follow your contract. Changes through the API are paused until it is back.</p>
        </div>
      )}

      <section aria-labelledby="code" className="mt-10">
        <h2 id="code" className="text-2xl">Code for the website</h2>
        <p className="mt-2">{site.firstSeenAt ? `Working on the website since ${fmt(site.firstSeenAt)}${site.lastSeenAt ? `, last seen ${fmt(site.lastSeenAt)}` : ""}${site.codeCheckedAt ? `, last checked ${fmt(site.codeCheckedAt)}` : ""}.` : "Not seen on the website yet. PayLock starts watching the website the first time the code runs there."}</p>
        <p className="mt-2">Paste this line into every page of {site.domain}, just before the closing head tag. On WordPress, a header and footer code plugin does this.</p>
        <label htmlFor="snip" className="mt-4 block font-semibold">PayLock code</label>
        <textarea id="snip" readOnly rows={3} className="input mt-1 w-full font-mono text-sm" value={snippet} />
      </section>

      <section aria-labelledby="sch" className="mt-10">
        <h2 id="sch" className="text-2xl">Schedule</h2>
        <div className="scroll-region mt-4" role="region" aria-labelledby="sch" tabIndex={0}>
          <table className="table">
            <thead><tr><th scope="col">Instalment</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {site.instalments.map((i) => (
                <tr key={i.id}><td>{i.label}</td><td>{fmt(i.dueAt)}</td><td>{money(Number(i.amount), site.currency)}</td><td>{i.paidAt ? `Paid ${fmt(i.paidAt)}` : isLate(i.dueAt) ? "Late" : "Upcoming"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="pays" className="mt-10">
        <h2 id="pays" className="text-2xl">Payments</h2>
        {site.payments.length === 0 ? <p className="mt-4">No payments yet.</p> : (
          <div className="scroll-region mt-4" role="region" aria-labelledby="pays" tabIndex={0}>
            <table className="table">
              <thead><tr><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">How</th><th scope="col">Status</th><th scope="col">Reference</th></tr></thead>
              <tbody>
                {site.payments.map((p) => (
                  <tr key={p.providerRef}><td>{fmt(p.createdAt)}</td><td>{money(Number(p.amount), site.currency)}</td><td>{PROVIDER_WORDS[p.provider] ?? p.provider}</td><td>{STATUS_WORDS[p.status] ?? p.status}</td><td className="font-mono text-sm">{p.providerRef}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
