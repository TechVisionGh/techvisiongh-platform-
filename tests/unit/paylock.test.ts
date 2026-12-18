import { describe, expect, it } from "vitest";
import { computeLockState, originAllowed, reminderKind } from "../../src/lib/paylock/state";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const plan = [
  { id: "1", label: "Deposit", amount: 2400, dueAt: d("2026-11-01"), paidAt: d("2026-11-01") },
  { id: "2", label: "Month 2", amount: 1200, dueAt: d("2026-12-01"), paidAt: null },
  { id: "3", label: "Month 3", amount: 1200, dueAt: d("2027-01-01"), paidAt: null },
];
const opts = { warnDays: 0, graceDays: 7, override: "AUTO" as const };

describe("paylock lock state", () => {
  it("is not late on the due date itself", () => {
    expect(computeLockState(plan, d("2026-12-01"), opts).state).toBe("ok");
    expect(computeLockState(plan, d("2026-12-02"), opts).state).toBe("warn");
  });
  it("is ok before anything is due", () => {
    const r = computeLockState(plan, d("2026-11-20"), opts);
    expect(r.state).toBe("ok");
    expect(r.balance).toBe(2400);
    expect(r.nextDue?.label).toBe("Month 2");
  });
  it("warns inside the grace period and says when it locks", () => {
    const r = computeLockState(plan, d("2026-12-04"), opts);
    expect(r.state).toBe("warn");
    expect(r.overdueAmount).toBe(1200);
    expect(r.daysOverdue).toBe(3);
    expect(r.locksAt?.toISOString().slice(0, 10)).toBe("2026-12-08");
  });
  it("locks once the grace period is over", () => {
    expect(computeLockState(plan, d("2026-12-08"), opts).state).toBe("locked");
  });
  it("unlocks as soon as the overdue instalment is paid", () => {
    const paid = plan.map((i) => (i.id === "2" ? { ...i, paidAt: d("2026-12-09") } : i));
    expect(computeLockState(paid, d("2026-12-09"), opts).state).toBe("ok");
  });
  it("respects manual overrides", () => {
    expect(computeLockState(plan, d("2026-12-20"), { ...opts, override: "FORCE_UNLOCK" }).state).toBe("ok");
    expect(computeLockState(plan, d("2026-11-20"), { ...opts, override: "FORCE_LOCK" }).state).toBe("locked");
  });
  it("is ok when fully paid", () => {
    const all = plan.map((i) => ({ ...i, paidAt: d("2026-11-01") }));
    const r = computeLockState(all, d("2027-03-01"), opts);
    expect(r.state).toBe("ok");
    expect(r.balance).toBe(0);
  });
});

describe("paylock helpers", () => {
  it("picks the right reminder", () => {
    expect(reminderKind(d("2026-12-10"), d("2026-12-07"), 7)).toBe("before-due");
    expect(reminderKind(d("2026-12-10"), d("2026-12-10"), 7)).toBe("due");
    expect(reminderKind(d("2026-12-10"), d("2026-12-12"), 7)).toBe("overdue");
    expect(reminderKind(d("2026-12-10"), d("2026-12-17"), 7)).toBe("locked");
    expect(reminderKind(d("2026-12-10"), d("2026-12-01"), 7)).toBeNull();
    expect(reminderKind(d("2026-12-10"), d("2026-12-08"), 7)).toBe("before-due"); // a missed run is caught up
    expect(reminderKind(d("2026-12-10"), d("2026-12-19"), 7)).toBe("locked");
    expect(reminderKind(d("2026-12-10"), d("2026-12-25"), 7)).toBeNull(); // no endless messages
  });
  it("only answers the registered domain", () => {
    expect(originAllowed("https://www.client.com", "client.com")).toBe(true);
    expect(originAllowed("https://shop.client.com", "https://client.com/")).toBe(true);
    expect(originAllowed("https://evil.com", "client.com")).toBe(false);
    expect(originAllowed(null, "client.com")).toBe(false);
  });
});

import { daysToRenewal, extendPaidUntil, subscriptionActive } from "../../src/lib/paylock/plan";
describe("paylock plans", () => {
  const now = d("2026-12-18");
  it("managed is always on", () => expect(subscriptionActive("MANAGED", null, now)).toBe(true));
  it("own gateway needs the monthly fee, with 5 days grace", () => {
    expect(subscriptionActive("OWN_GATEWAY", null, now)).toBe(false);
    expect(subscriptionActive("OWN_GATEWAY", d("2026-12-15"), now)).toBe(true);
    expect(subscriptionActive("OWN_GATEWAY", d("2026-12-12"), now)).toBe(false);
  });
  it("a switched-off company is off", () => expect(subscriptionActive("MANAGED", null, now, false)).toBe(false));
  it("paying early extends from the current end", () => expect(extendPaidUntil(d("2027-01-10"), 1, now).toISOString().slice(0, 10)).toBe("2027-02-10"));
  it("paying late starts from today", () => expect(extendPaidUntil(d("2026-11-01"), 1, now).toISOString().slice(0, 10)).toBe("2027-01-18"));
  it("month ends stay in the month", () => expect(extendPaidUntil(null, 1, d("2027-01-31")).toISOString().slice(0, 10)).toBe("2027-02-28"));
  it("counts days to renewal", () => expect(daysToRenewal(d("2026-12-21"), now)).toBe(3));
});

import { buildSchedule, parseSchedule } from "../../src/lib/paylock/plan";
describe("paylock schedules", () => {
  it("builds a deposit and equal months that add up exactly", () => {
    const s = buildSchedule({ total: 10000, depositPercent: 40, months: 3, start: "2027-01-31", depositPaid: true });
    expect(s.map((i) => i.amount)).toEqual([4000, 2000, 2000, 2000]);
    expect(s.map((i) => i.dueAt)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(s[0].paid).toBe(true);
    const odd = buildSchedule({ total: 1000, depositPercent: 0, months: 3, start: "2027-01-01", depositPaid: false });
    expect(odd.reduce((n, i) => n + i.amount, 0)).toBeCloseTo(1000, 2);
    expect(odd).toHaveLength(3);
  });
  it("reads typed lines", () => {
    const r = parseSchedule("Deposit, 2,400, 2026-11-01, paid\n\nMonth 2, 1200, 2026-12-01");
    expect(r).toEqual({ ok: true, items: [
      { label: "Deposit", amount: 2400, dueAt: "2026-11-01", paid: true },
      { label: "Month 2", amount: 1200, dueAt: "2026-12-01", paid: false },
    ] });
  });
  it("points at the bad line", () => {
    expect(parseSchedule("Deposit, 100, 2026-11-01\nMonth 2, abc, 2026-12-01")).toMatchObject({ ok: false, line: 2 });
    expect(parseSchedule("Month 2, 100, 01/12/2026")).toMatchObject({ ok: false, line: 1 });
    expect(parseSchedule("")).toMatchObject({ ok: false });
  });
});

import { feeReminderKind } from "../../src/lib/paylock/plan";
describe("company fee reminders", () => {
  const now = d("2026-12-18");
  it("warns a week before, on the day, and when the service pauses", () => {
    expect(feeReminderKind(d("2026-12-24"), now)).toBe("week-before");
    expect(feeReminderKind(d("2026-12-19"), now)).toBe("due");
    expect(feeReminderKind(d("2026-12-14"), now)).toBe("due");
    expect(feeReminderKind(d("2026-12-11"), now)).toBe("lapsed");
    expect(feeReminderKind(d("2027-02-01"), now)).toBeNull();
    expect(feeReminderKind(d("2026-11-01"), now)).toBeNull();
    expect(feeReminderKind(null, now)).toBeNull();
  });
});
