import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { SITE_URL } from "@/lib/site";
import { feeReminderKind } from "./plan";
import { agencyLive, privatePayUrl, siteState } from "./service";
import { reminderKind } from "./state";
import { emailReady, sendEmail, sendSms, sendWhatsApp, smsReady, whatsappReady, type Sent } from "./channels";

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const DAY = 86_400_000;

type Kind = "before-due" | "due" | "overdue" | "locked";

/** The words of a client reminder. Plain English, no jargon; amounts and dates from our own records. */
export function clientMessage(k: Kind, o: { client: string; site: string; agency: string; amount: string; dueAt: Date; pausesOn: Date; payUrl: string }) {
  const when = k === "before-due" ? `on ${fmt(o.dueAt)}` : k === "due" ? "today" : k === "overdue" ? `since ${fmt(o.dueAt)}` : "and the website is paused";
  const text =
    k === "before-due" ? `Hello ${o.client}, your ${o.site} payment of ${o.amount} is due on ${fmt(o.dueAt)}. Pay here: ${o.payUrl} Thank you. ${o.agency}` :
    k === "due" ? `Hello ${o.client}, your ${o.site} payment of ${o.amount} is due today. Pay here: ${o.payUrl} Thank you. ${o.agency}` :
    k === "overdue" ? `Hello ${o.client}, your ${o.site} payment of ${o.amount} is late. The website will be paused on ${fmt(o.pausesOn)} unless it is paid. Pay here: ${o.payUrl} ${o.agency}` :
    `Hello ${o.client}, ${o.site} is paused because a payment of ${o.amount} is late. Nothing was deleted. It comes back online as soon as you pay: ${o.payUrl} ${o.agency}`;
  const subject = k === "locked" ? `${o.site} is paused until payment` : k === "overdue" ? `Payment for ${o.site} is late` : `Payment for ${o.site} is due ${k === "due" ? "today" : "soon"}`;
  return { text, subject, whatsapp: [o.client, o.site, o.amount, when, o.payUrl] as [string, string, string, string, string] };
}

/** Claims a reminder slot first (unique per instalment, stage and channel), so it is never sent twice, even by two runs at once. */
async function once(claim: () => Promise<{ id: string }>, send: () => Promise<Sent>, mark: (id: string, ok: boolean) => Promise<unknown>) {
  let row: { id: string };
  try {
    row = await claim();
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "skipped" as const;
    throw e;
  }
  const r = await send();
  await mark(row.id, r.ok);
  return r.ok ? ("sent" as const) : ("failed" as const);
}

export interface RunReport { sent: number; failed: number; skipped: number; details: string[] }

/** Sends every reminder that is due now. Safe to run many times a day. */
export async function runReminders(now = new Date()): Promise<RunReport> {
  const report: RunReport = { sent: 0, failed: 0, skipped: 0, details: [] };
  const tally = (r: "sent" | "failed" | "skipped", what: string) => { report[r]++; if (r !== "skipped") report.details.push(`${r}: ${what}`); };

  // ---- Clients: their instalments ----
  const sites = await db.paylockSite.findMany({
    where: { instalments: { some: { paidAt: null, dueAt: { lte: new Date(now.getTime() + 4 * DAY) } } } },
    include: { agency: true, instalments: { orderBy: { dueAt: "asc" } } },
  });
  for (const site of sites) {
    if (!agencyLive(site.agency, now) || site.override === "FORCE_UNLOCK") continue; // never chase clients of a paused company or an agreed extension
    const state = siteState(site, now);
    // One reminder per site per run: about the oldest unpaid instalment, for the total due.
    const inst = site.instalments.find((i) => !i.paidAt);
    if (!inst) continue;
    const kind = reminderKind(inst.dueAt, now, site.graceDays);
    if (!kind) continue;
    const amount = money(kind === "before-due" || kind === "due" ? Math.max(Number(inst.amount), state.overdueAmount) : state.overdueAmount, site.currency);
    const m = clientMessage(kind, { client: site.clientName, site: site.name, agency: site.agency.name, amount, dueAt: inst.dueAt, pausesOn: new Date(inst.dueAt.getTime() + site.graceDays * DAY), payUrl: privatePayUrl(SITE_URL, site.siteKey) });
    const channels: [string, () => Promise<Sent>][] = [];
    if (site.clientPhone && (await smsReady())) channels.push(["sms", () => sendSms(site.clientPhone, m.text, `pl-${inst.id}-${kind}`)]);
    if (site.clientPhone && whatsappReady()) channels.push(["whatsapp", () => sendWhatsApp(site.clientPhone, m.whatsapp)]);
    if (site.clientEmail && emailReady()) channels.push(["email", () => sendEmail(site.clientEmail, m.subject, m.text)]);
    for (const [channel, send] of channels) {
      const r = await once(
        () => db.paylockReminder.create({ data: { siteId: site.id, instalmentId: inst.id, kind, channel } }),
        send,
        (id, ok) => (ok ? db.paylockReminder.update({ where: { id }, data: { ok: true } }) : db.paylockReminder.delete({ where: { id } })), // failed: retry next run
      );
      tally(r, `${site.name} ${kind} by ${channel}`);
    }
  }

  // ---- Companies: their monthly fee to Tech Vision GH ----
  const companies = await db.paylockAgency.findMany({ where: { plan: "OWN_GATEWAY", active: true, paidUntil: { not: null } } });
  for (const a of companies) {
    const kind = feeReminderKind(a.paidUntil, now);
    if (!kind) continue;
    const fee = money(Number(a.monthlyFee), a.feeCurrency);
    const text =
      kind === "week-before" ? `Hello ${a.name}, your PayLock subscription of ${fee} a month renews on ${fmt(a.paidUntil!)}. Please pay Tech Vision GH before then so your dashboard keeps working.` :
      kind === "due" ? `Hello ${a.name}, your PayLock subscription of ${fee} is due. Please pay Tech Vision GH within 5 days to keep your dashboard and API running. Your clients' websites are not affected.` :
      `Hello ${a.name}, your PayLock dashboard and API are paused because the monthly fee of ${fee} was not paid. Your clients' websites stay online. Pay Tech Vision GH to turn it back on.`;
    const channels: [string, () => Promise<Sent>][] = [];
    if (emailReady()) channels.push(["email", () => sendEmail(a.email, kind === "lapsed" ? "Your PayLock service is paused" : "Your PayLock subscription", text)]);
    if (a.phone && (await smsReady())) channels.push(["sms", () => sendSms(a.phone, text, `plfee-${a.id}-${kind}`)]);
    for (const [channel, send] of channels) {
      const r = await once(
        () => db.paylockFeeReminder.create({ data: { agencyId: a.id, periodEnd: a.paidUntil!, kind, channel } }),
        send,
        (id, ok) => (ok ? db.paylockFeeReminder.update({ where: { id }, data: { ok: true } }) : db.paylockFeeReminder.delete({ where: { id } })),
      );
      tally(r, `${a.name} fee ${kind} by ${channel}`);
    }
  }
  return report;
}
