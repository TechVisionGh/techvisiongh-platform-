import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { agencyLive, loadSite, payToken, siteState } from "@/lib/paylock/service";
import { safeEqual } from "@/lib/security";
import { isLate } from "@/lib/paylock/state";
import { providerFor } from "@/lib/paylock/providers";
import { money } from "@/lib/portal";
import { startPayment } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pay your website instalment", robots: { index: false, follow: false } };

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function PayPage({ params, searchParams }: { params: Promise<{ siteKey: string }>; searchParams: Promise<{ paid?: string; error?: string; t?: string }> }) {
  const { siteKey } = await params;
  const q = await searchParams;
  const site = await loadSite(siteKey);
  if (!site) notFound();
  const s = siteState(site);
  const payNow = s.overdueAmount > 0 ? s.overdueAmount : (s.nextDue?.amount ?? 0);
  const pay = startPayment.bind(null, siteKey);
  // Full details only with the private link; the public link (from the website's notice) shows what is due.
  const full = !!q.t && safeEqual(q.t, payToken(siteKey));
  const live = agencyLive(site.agency);
  const hosted = live ? (providerFor(site.agency)?.hostedChoice ?? false) : false;

  if (!live) {
    return (
      <div className="shell max-w-2xl py-14">
        <h1 className="text-4xl">{site.name}</h1>
        <p className="mt-4 text-lg">Online payment for this plan is not available right now. Please contact {site.agency.name} to pay.</p>
      </div>
    );
  }

  return (
    <div className="shell max-w-2xl py-14">
      <p className="text-sm text-muted">{site.agency.name} · PayLock</p>
      <h1 className="mt-2 text-4xl">{site.name}</h1>
      {full && <p className="mt-2 text-lg">Payment plan for {site.clientName}</p>}

      {q.paid && <p role="status" className="mt-6 rounded-lg border p-4">Thank you. Your payment was received{s.state === "ok" ? " and the website is fully online." : "."}</p>}
      {q.error === "provider" && <p role="alert" className="mt-6 rounded-lg border p-4">Online payment is not available right now. Please contact {site.agency.name}.</p>}
      {q.error === "number" && <p role="alert" className="mt-6 rounded-lg border p-4">Please enter a Ghana Mobile Money number, such as 024 123 4567, and choose the network.</p>}
      {q.error === "busy" && <p role="alert" className="mt-6 rounded-lg border p-4">Too many attempts. Please try again in a while.</p>}

      <section aria-labelledby="status" className="mt-8 rounded-xl border p-6">
        <h2 id="status" className="text-2xl">
          {s.state === "locked" ? "Website paused" : s.state === "warn" ? "Payment overdue" : s.balance === 0 ? "Fully paid" : "Up to date"}
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><dt className="text-sm text-muted">Due now</dt><dd className="text-xl">{money(s.overdueAmount, site.currency)}</dd></div>
          {full && <div><dt className="text-sm text-muted">Remaining balance</dt><dd className="text-xl">{money(s.balance, site.currency)}</dd></div>}
          {s.locksAt && <div><dt className="text-sm text-muted">Pauses on</dt><dd>{fmt(s.locksAt)}</dd></div>}
          {full && s.nextDue && <div><dt className="text-sm text-muted">Next instalment</dt><dd>{money(s.nextDue.amount, site.currency)} on {fmt(s.nextDue.dueAt)}</dd></div>}
        </dl>
      </section>

      {payNow > 0 && hosted && (
        <section aria-labelledby="paynow" className="mt-8 rounded-xl border p-6">
          <h2 id="paynow" className="text-2xl">Pay {money(payNow, site.currency)}</h2>
          <p className="mt-2">Pay by Mobile Money or card on the secure payment page.</p>
          <form action={pay} className="mt-4"><input type="hidden" name="method" value="card" /><button className="rounded-lg bg-[var(--fg,#111)] px-5 py-3 font-semibold text-[var(--bg,#fff)]">Pay now</button></form>
        </section>
      )}

      {payNow > 0 && !hosted && (
        <section aria-labelledby="paynow" className="mt-8 rounded-xl border p-6">
          <h2 id="paynow" className="text-2xl">Pay {money(payNow, site.currency)}</h2>
          <form action={pay} className="mt-4">
            <input type="hidden" name="method" value="momo" />
            <h3 className="text-lg font-semibold">Mobile Money</h3>
            <label className="mt-3 block" htmlFor="pl-number">Mobile Money number</label>
            <input id="pl-number" name="number" type="tel" inputMode="tel" autoComplete="tel" required className="mt-1 w-full rounded-lg border px-3 py-2" placeholder="024 123 4567" />
            <fieldset className="mt-3">
              <legend>Network</legend>
              <div className="mt-1 flex flex-wrap gap-4">
                {["MTN", "Telecel", "AirtelTigo"].map((n, i) => (
                  <label key={n} className="flex items-center gap-2"><input type="radio" name="network" value={n} defaultChecked={i === 0} /> {n}</label>
                ))}
              </div>
            </fieldset>
            <button className="mt-4 rounded-lg bg-[var(--fg,#111)] px-5 py-3 font-semibold text-[var(--bg,#fff)]">Send prompt to my phone</button>
          </form>
          <form action={pay} className="mt-6 border-t pt-6">
            <input type="hidden" name="method" value="card" />
            <h3 className="text-lg font-semibold">Card</h3>
            <p className="mt-1">Visa, Mastercard or American Express, on Bridge&apos;s secure page.</p>
            <button className="mt-3 rounded-lg border px-5 py-3 font-semibold">Pay by card</button>
          </form>
        </section>
      )}

      {!full && <p className="mt-8">The full payment plan is in the link we send with each reminder, or in your client portal.</p>}
      {full && <section aria-labelledby="schedule" className="mt-8">
        <h2 id="schedule" className="text-2xl">Schedule</h2>
        <table className="mt-4 w-full text-left">
          <thead><tr><th scope="col" className="py-2">Instalment</th><th scope="col">Due</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {site.instalments.map((i) => (
              <tr key={i.id} className="border-t">
                <td className="py-2">{i.label}</td><td>{fmt(i.dueAt)}</td><td>{money(i.amount, site.currency)}</td>
                <td>{i.paidAt ? "Paid" : isLate(i.dueAt) ? "Late" : "Upcoming"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>}
    </div>
  );
}
