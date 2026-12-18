/**
 * PayLock plans. Pure functions.
 *  - MANAGED: Tech Vision GH's own projects. Always active; money goes to Tech Vision's Bridge account.
 *  - OWN_GATEWAY: a company with its own gateway pays a fixed monthly fee. When the fee lapses (after a short
 *    grace), the company's dashboard and API pause, and its clients' sites are NEVER locked because of it.
 */
export type Plan = "MANAGED" | "OWN_GATEWAY";
export const SUBSCRIPTION_GRACE_DAYS = 5;
const DAY = 86_400_000;

export function subscriptionActive(plan: Plan, paidUntil: Date | null, now: Date, active = true) {
  if (!active) return false;
  if (plan === "MANAGED") return true;
  return !!paidUntil && paidUntil.getTime() + SUBSCRIPTION_GRACE_DAYS * DAY >= now.getTime();
}

/** New paid-until date after paying for some months. Paying early extends from the current end date. */
export function extendPaidUntil(paidUntil: Date | null, months: number, now: Date) {
  const start = paidUntil && paidUntil > now ? new Date(paidUntil) : new Date(now);
  const d = new Date(start);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 Jan + 1 month = 28/29 Feb, not 3 Mar
  return d;
}

/** Days until renewal (negative when overdue). */
export function daysToRenewal(paidUntil: Date | null, now: Date) {
  return paidUntil ? Math.ceil((paidUntil.getTime() - now.getTime()) / DAY) : -Infinity;
}

export interface DraftInstalment { label: string; amount: number; dueAt: string; paid: boolean }

/**
 * Builds a schedule from a total: a deposit (paid at the start) and equal monthly payments.
 * The last payment absorbs rounding so the plan adds up to the total exactly.
 */
export function buildSchedule(o: { total: number; depositPercent: number; months: number; start: string; depositPaid: boolean }): DraftInstalment[] {
  const deposit = Math.round(o.total * o.depositPercent) / 100;
  const rest = Math.round((o.total - deposit) * 100) / 100;
  const each = Math.floor((rest / o.months) * 100) / 100;
  const out: DraftInstalment[] = [];
  if (deposit > 0) out.push({ label: `Deposit (${o.depositPercent}%)`, amount: deposit, dueAt: o.start, paid: o.depositPaid });
  for (let m = 1; m <= o.months; m++) {
    const amount = m === o.months ? Math.round((rest - each * (o.months - 1)) * 100) / 100 : each;
    out.push({ label: `Payment ${m} of ${o.months}`, amount, dueAt: addMonths(o.start, m), paid: false });
  }
  return out;
}

/**
 * Reads a schedule typed one instalment per line: "Label, amount, YYYY-MM-DD" and optionally ", paid".
 * Returns the instalments, or the line number and problem for the first bad line.
 */
export function parseSchedule(text: string): { ok: true; items: DraftInstalment[] } | { ok: false; line: number; problem: string } {
  const items: DraftInstalment[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    // Read from the ends so amounts like "2,400" (with a thousands comma) still work:
    // first part = name, optional last part = "paid", the date before it, the amount in between.
    const parts = raw.split(",").map((p) => p.trim());
    const paid = /^paid$/i.test(parts[parts.length - 1] ?? "");
    if (paid) parts.pop();
    if (parts.length < 3) return { ok: false, line: i + 1, problem: "needs a name, an amount and a date, separated by commas" };
    const label = parts[0];
    const dueAt = parts[parts.length - 1];
    const amountText = parts.slice(1, -1).join("");
    if (!/^[\s\d.]+$/.test(amountText.replace(/^(GHS|GH₵|₵)\s*/i, ""))) return { ok: false, line: i + 1, problem: "the amount is not a number above zero" };
    const amount = Number(amountText.replace(/[^0-9.]/g, ""));
    if (!label || label.length > 60) return { ok: false, line: i + 1, problem: "the name is missing or too long" };
    if (!(amount > 0) || amount > 10_000_000) return { ok: false, line: i + 1, problem: "the amount is not a number above zero" };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueAt) || isNaN(Date.parse(dueAt))) return { ok: false, line: i + 1, problem: "the date must look like 2027-01-31" };
    items.push({ label, amount, dueAt, paid });
  }
  if (items.length === 0) return { ok: false, line: 1, problem: "no instalments were entered" };
  if (items.length > 60) return { ok: false, line: 61, problem: "a plan can have at most 60 instalments" };
  return { ok: true, items };
}

function addMonths(isoDate: string, months: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Which reminder a company should get about its monthly fee, or null. Stages span days so a missed run catches up. */
export function feeReminderKind(paidUntil: Date | null, now: Date): "week-before" | "due" | "lapsed" | null {
  if (!paidUntil) return null;
  const days = Math.floor((paidUntil.getTime() - now.getTime()) / DAY);
  if (days <= 7 && days > 1) return "week-before";
  if (days <= 1 && days >= -SUBSCRIPTION_GRACE_DAYS) return "due";
  if (days < -SUBSCRIPTION_GRACE_DAYS && days >= -SUBSCRIPTION_GRACE_DAYS - 3) return "lapsed";
  return null;
}
