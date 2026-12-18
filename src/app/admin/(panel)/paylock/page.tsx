import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { daysToRenewal } from "@/lib/paylock/plan";
import { agencyLive, siteState } from "@/lib/paylock/service";
import { AddCompanyForm, RunRemindersForm, SignupFeeForm, SmsSettingsForm, SmsTestForm } from "@/components/paylock/Forms";
import { signupFee } from "@/lib/paylock/signup";
import { cronCommand, cronFileCommand, writeCronHeaderFile } from "@/lib/paylock/cron";
import { smsConfig, whatsappReady } from "@/lib/paylock/channels";
import { smtpAccount } from "@/lib/mail";
import { addCompanyAction, runRemindersAction, saveSmsAction, setSignupFeeAction, testSmsAction } from "../../paylock-actions";

export const metadata = { title: "PayLock" };
export const dynamic = "force-dynamic";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function PaylockHome() {
  const s = await requireStaff();
  const lastRun = await db.setting.findUnique({ where: { key: "paylock:cronLastRun" } });
  const sms = await smsConfig();
  const cronFile = s.user.role === "ADMIN" ? await writeCronHeaderFile() : null;
  const companies = await db.paylockAgency.findMany({ orderBy: [{ plan: "asc" }, { name: "asc" }], include: { sites: { include: { instalments: true } } } });
  const now = new Date();
  const rows = companies.map((a) => {
    const states = a.sites.map((site) => siteState({ ...site, agency: a }));
    return { a, sites: a.sites.length, locked: states.filter((x) => x.state === "locked").length, late: states.filter((x) => x.state === "warn").length, live: agencyLive(a, now), days: daysToRenewal(a.paidUntil, now) };
  });
  const own = rows.filter((r) => r.a.plan === "OWN_GATEWAY");
  const monthly = own.filter((r) => r.live).reduce((n, r) => n + Number(r.a.monthlyFee), 0);
  const dueSoon = own.filter((r) => r.days <= 7);

  return (
    <div>
      <h1 className="text-4xl">PayLock</h1>
      <p className="mt-2 max-w-2xl">Websites paid in instalments. Your own projects are paid into Tech Vision GH&apos;s Bridge account. Companies on their own gateway collect their own money and pay you a monthly fee. Companies can read the <a href="/paylock-guide" className="underline">PayLock guide</a>; setup steps are in docs/PAYLOCK.md.</p>

      <dl className="mt-8 grid gap-4 sm:grid-cols-4">
        <div className="card p-4"><dt className="text-sm text-muted">Websites</dt><dd className="text-3xl">{rows.reduce((n, r) => n + r.sites, 0)}</dd></div>
        <div className="card p-4"><dt className="text-sm text-muted">Paused now</dt><dd className="text-3xl">{rows.reduce((n, r) => n + r.locked, 0)}</dd></div>
        <div className="card p-4"><dt className="text-sm text-muted">Monthly fees from companies</dt><dd className="text-3xl">{money(monthly, "GHS")}</dd></div>
        <div className="card p-4"><dt className="text-sm text-muted">Fees due within 7 days or late</dt><dd className="text-3xl">{dueSoon.length}</dd></div>
      </dl>

      <section aria-labelledby="cos" className="mt-12">
        <h2 id="cos" className="text-2xl">Companies</h2>
        {rows.length === 0 ? <p className="mt-4">No companies yet. Add Tech Vision GH itself first, on the managed plan, for your own projects.</p> : (
          <div className="scroll-region mt-4" role="region" aria-labelledby="cos" tabIndex={0}>
            <table className="table">
              <thead><tr><th scope="col">Company</th><th scope="col">Plan</th><th scope="col">Websites</th><th scope="col">Monthly fee</th><th scope="col">Service</th></tr></thead>
              <tbody>
                {rows.map(({ a, sites, locked, late, live, days }) => (
                  <tr key={a.id}>
                    <th scope="row" className="!font-sans !text-base !normal-case !tracking-normal !text-ink"><Link href={`/admin/paylock/${a.slug}`} className="underline">{a.name}</Link></th>
                    <td>{a.plan === "MANAGED" ? "Managed by us" : "Own gateway"}{a.selfSignup && <span className="block text-sm">Signed up online{a.emailVerifiedAt ? "" : ", email not confirmed"}</span>}</td>
                    <td>{sites}{(locked || late) ? <span className="block text-sm">{locked} paused, {late} late</span> : null}</td>
                    <td>{a.plan === "MANAGED" ? "None" : money(Number(a.monthlyFee), a.feeCurrency)}</td>
                    <td>
                      <strong>{!a.active ? "Switched off" : live ? "Running" : "Paused, fee not paid"}</strong>
                      {a.plan === "OWN_GATEWAY" && <span className="block text-sm">{a.paidUntil ? `${days >= 0 ? "Paid to" : "Expired"} ${fmt(a.paidUntil)}` : "Never paid"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {s.user.role === "ADMIN" && (
        <section aria-labelledby="rem" className="mt-14 max-w-xl">
          <h2 id="rem" className="text-2xl">Reminders</h2>
          <p className="mt-2">Clients get a reminder 3 days before each payment, on the day, when it is late and when the website pauses. Companies get one a week before their fee, on the day and when their service pauses. Each is sent once. The daily job sends them; you can also send them now.</p>
          <ul className="mt-3 list-disc pl-6">
            <li>Text messages (Moolre): {sms ? `on, sent as ${sms.sender}${sms.source === "hpanel" ? " (key set in hPanel)" : ""}` : "off, add your Moolre key below"}</li>
            <li>WhatsApp: {whatsappReady() ? "on" : "off, add the WhatsApp settings in hPanel"}</li>
            <li>Email: {smtpAccount() ? "on" : "off, set up mail in Settings"}</li>
          </ul>
          <div className="mt-6"><RunRemindersForm action={runRemindersAction} /></div>
          <h3 id="sms" className="mt-10 text-xl">Text messages (Moolre)</h3>
          {sms?.source === "hpanel" ? (
            <p className="mt-2">The Moolre key is set in hPanel, so it is managed there. Remove MOOLRE_VAS_KEY from hPanel to manage it here instead.</p>
          ) : (
            <div className="mt-4"><SmsSettingsForm action={saveSmsAction} sender={sms?.sender ?? "TechVision"} hasKey={!!sms} /></div>
          )}
          {sms && <div className="mt-6"><SmsTestForm action={testSmsAction} /></div>}

          <h3 className="mt-10 text-xl">Daily job (Hostinger cron)</h3>
          {(() => { const last = lastRun?.value as { at?: string; sent?: number; scanned?: number; codeMissing?: number } | null; return (
            <p className="mt-2">{last?.at ? `Last run ${new Date(last.at).toLocaleString("en-GB", { timeZone: "Africa/Accra", dateStyle: "medium", timeStyle: "short" })}: ${last.sent ?? 0} reminders sent, ${last.scanned ?? 0} websites checked${last.codeMissing ? `, code missing on ${last.codeMissing}` : ""}.` : "It has not run yet. Set it up with the steps below."}</p>
          ); })()}
          <ol className="mt-3 list-decimal space-y-1 pl-6">
            <li>In hPanel, open Advanced, then Cron Jobs.</li>
            <li>Choose Custom, and paste the command below.</li>
            <li>Set it to run once a day (for example minute 0, hour 7, every day, month and weekday), then save.</li>
          </ol>
          <label htmlFor="cron-cmd" className="mt-4 block font-semibold">Cron command</label>
          <textarea id="cron-cmd" readOnly rows={3} className="input mt-1 w-full font-mono text-sm" value={cronFile ? cronFileCommand(cronFile) : cronCommand() ?? "AUTH_SECRET is not set"} />
          <p className="mt-2 text-sm">{cronFile ? `The password is kept in a private file on the server (${cronFile}), so this command holds no secret.` : "This command contains the job's password: keep it private."}</p>
        </section>
      )}

      {s.user.role === "ADMIN" && (
        <section aria-labelledby="signup" className="mt-14 max-w-xl">
          <h2 id="signup" className="text-2xl">Company sign-up</h2>
          <p className="mt-2">Companies apply at <a href="/paylock-apply" className="underline">/paylock-apply</a>, confirm their email and pay the first month online; their account opens by itself. Companies that are already signed up keep their fee.</p>
          <div className="mt-6"><SignupFeeForm action={setSignupFeeAction} fee={await signupFee()} /></div>
        </section>
      )}

      {s.user.role === "ADMIN" && (
        <section aria-labelledby="addco" className="mt-14 max-w-xl">
          <h2 id="addco" className="text-2xl">Add a company yourself</h2>
          <div className="mt-6"><AddCompanyForm action={addCompanyAction} /></div>
        </section>
      )}
    </div>
  );
}
