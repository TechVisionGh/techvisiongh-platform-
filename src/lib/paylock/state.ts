/**
 * PayLock lock rules. Pure functions, no database, so they are easy to test.
 *
 * A site is:
 *  - "ok"      when nothing is overdue (or an override says so)
 *  - "warn"    when an instalment is overdue by at least warnDays but less than graceDays
 *  - "locked"  when an instalment is overdue by graceDays or more
 */

export type LockState = "ok" | "warn" | "locked";
export type Override = "AUTO" | "FORCE_UNLOCK" | "FORCE_LOCK";

export interface InstalmentLike {
  id: string;
  label: string;
  amount: number;
  dueAt: Date;
  paidAt: Date | null;
}

export interface LockResult {
  state: LockState;
  /** Amount needed now to clear everything that is overdue. */
  overdueAmount: number;
  /** Total still unpaid across the whole plan. */
  balance: number;
  daysOverdue: number;
  /** Date the site locks if nothing is paid (only for "warn"). */
  locksAt: Date | null;
  nextDue: { label: string; amount: number; dueAt: Date } | null;
}

const DAY = 86_400_000;

export function computeLockState(
  instalments: InstalmentLike[],
  now: Date,
  opts: { warnDays: number; graceDays: number; override: Override },
): LockResult {
  const unpaid = instalments.filter((i) => !i.paidAt).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  // A payment is late from the day after its due date: nothing shows on the due date itself.
  const overdue = unpaid.filter((i) => i.dueAt.getTime() + DAY <= now.getTime());
  const balance = round(unpaid.reduce((n, i) => n + i.amount, 0));
  const overdueAmount = round(overdue.reduce((n, i) => n + i.amount, 0));
  const oldest = overdue[0];
  const daysOverdue = oldest ? Math.floor((now.getTime() - oldest.dueAt.getTime()) / DAY) : 0;
  const upcoming = unpaid.find((i) => i.dueAt.getTime() + DAY > now.getTime());
  const nextDue = upcoming ? { label: upcoming.label, amount: upcoming.amount, dueAt: upcoming.dueAt } : null;

  let state: LockState = "ok";
  if (oldest) {
    if (daysOverdue >= opts.graceDays) state = "locked";
    else if (daysOverdue >= opts.warnDays) state = "warn";
  }
  if (opts.override === "FORCE_UNLOCK") state = "ok";
  if (opts.override === "FORCE_LOCK") state = "locked";

  const locksAt = state === "warn" && oldest ? new Date(oldest.dueAt.getTime() + opts.graceDays * DAY) : null;
  return { state, overdueAmount, balance, daysOverdue, locksAt, nextDue };
}

/**
 * Which reminder stage an unpaid instalment is in. Each stage covers a few days, so a missed daily run
 * still sends it the next day; each stage is sent at most once per channel (enforced in the database).
 */
export function reminderKind(dueAt: Date, now: Date, graceDays: number): "before-due" | "due" | "overdue" | "locked" | null {
  const days = Math.floor((now.getTime() - dueAt.getTime()) / DAY);
  if (days >= -3 && days < 0) return "before-due";
  if (days === 0) return "due";
  if (days > 0 && days < graceDays) return "overdue";
  if (days >= graceDays && days < graceDays + 3) return "locked";
  return null;
}

/** Domain check for the snippet: the page's origin must match the registered domain (or a subdomain). */
/** True once an unpaid instalment is late (the day after its due date). */
export function isLate(dueAt: Date, now = new Date()) {
  return dueAt.getTime() + DAY <= now.getTime();
}

export function originAllowed(origin: string | null, domain: string) {
  if (!domain) return true;
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname.toLowerCase();
    const d = domain.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
    return host === d || host.endsWith(`.${d}`) || (host === "localhost" && process.env.NODE_ENV !== "production");
  } catch {
    return false;
  }
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
