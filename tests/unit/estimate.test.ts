import { describe, expect, it } from "vitest";
import { computeEstimate, paymentSchedule, PLANS } from "../../src/lib/estimate";

const growth = { packageId: "growth", extras: [] as string[], pages: 0 };

describe("instant estimate", () => {
  it("uses the portfolio package prices", () => {
    expect(computeEstimate({ ...growth, packageId: "starter", plan: "full" }).total).toBe(1500);
    expect(computeEstimate({ ...growth, plan: "full" }).total).toBe(3500);
    const p = computeEstimate({ ...growth, packageId: "premium", plan: "full" });
    expect(p.total).toBe(7000);
    expect(p.pkg.from).toBe(true);
  });

  it("matches the worked example on the instalments page", () => {
    expect(computeEstimate({ ...growth, plan: "full" }).schedule.map((s) => s.amount)).toEqual([1750, 875, 875]);
    const m3 = computeEstimate({ ...growth, plan: "m3" });
    expect(m3.total).toBe(3850);
    expect(m3.schedule.map((s) => s.amount)).toEqual([1925, 642, 642, 641]);
    const m6 = computeEstimate({ ...growth, plan: "m6" });
    expect(m6.total).toBe(4200);
    expect(m6.schedule.map((s) => s.amount)).toEqual([2100, 350, 350, 350, 350, 350, 350]);
  });

  it("schedules always add up to the total", () => {
    for (const plan of PLANS) for (const total of [1000, 1234, 9999, 55555]) {
      expect(paymentSchedule(plan, total).reduce((s, l) => s + l.amount, 0)).toBe(total);
    }
  });

  it("never charges for a feature the package already includes", () => {
    const g = computeEstimate({ ...growth, extras: ["momo", "whatsapp", "seo", "blog"], plan: "full" });
    expect(g.lines.map((l) => l.label)).toEqual(["Growth package", "Blog or news section"]);
    const s = computeEstimate({ ...growth, packageId: "starter", extras: ["momo"], plan: "full" });
    expect(s.total).toBe(2000);
  });

  it("ignores unknown packages and features, clamps pages and applies the plan minimum", () => {
    const e = computeEstimate({ packageId: "gold", extras: ["free-money"], pages: 500, plan: "m3" });
    expect(e.pkg.id).toBe("starter");
    expect(e.lines.find((l) => l.label.includes("extra page"))?.amount).toBe(30 * 250);
    expect(computeEstimate({ ...growth, packageId: "starter", plan: "m3" }).charge).toBe(150);
  });

  it("falls back to paying in full for an unknown plan", () => {
    expect(computeEstimate({ ...growth, plan: "m24" }).plan.id).toBe("full");
  });
});
