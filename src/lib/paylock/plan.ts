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
