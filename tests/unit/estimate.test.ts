import { describe, expect, it } from "vitest";
import { computeEstimate, paymentSchedule, PLANS } from "../../src/lib/estimate";

const base = { basePrice: 2000, serviceSlug: "corporate-website-development", extras: [] as string[], pages: 0 };

describe("instant estimate", () => {
  it("matches the worked example on the instalments page", () => {
    const full = computeEstimate({ ...base, plan: "full" });
    expect(full.total).toBe(2000);
    expect(full.schedule.map((s) => s.amount)).toEqual([1000, 500, 500]);

    const m3 = computeEstimate({ ...base, plan: "m3" });
    expect(m3.charge).toBe(200);
    expect(m3.schedule.map((s) => s.amount)).toEqual([1100, 367, 367, 366]);

    const m6 = computeEstimate({ ...base, plan: "m6" });
    expect(m6.total).toBe(2400);
    expect(m6.schedule.map((s) => s.amount)).toEqual([1200, 200, 200, 200, 200, 200, 200]);
  });

  it("schedules always add up to the total", () => {
    for (const plan of PLANS) for (const total of [1000, 1234, 9999, 55555]) {
      const sum = paymentSchedule(plan, total).reduce((s, l) => s + l.amount, 0);
      expect(sum).toBe(total);
    }
  });

  it("never charges for a feature the project type already includes", () => {
    const shop = computeEstimate({ ...base, basePrice: 5000, serviceSlug: "ecommerce-development", extras: ["shop", "momo", "blog"], plan: "full" });
    expect(shop.lines.map((l) => l.label)).toEqual(["Starting price", "Blog or news section"]);
  });

  it("ignores unknown features, clamps pages and applies the plan minimum", () => {
    const e = computeEstimate({ ...base, basePrice: 1000, extras: ["free-money"], pages: 500, plan: "m3" });
    expect(e.lines.find((l) => l.label.includes("extra page"))?.amount).toBe(30 * 250);
    expect(computeEstimate({ ...base, basePrice: 1000, plan: "m3" }).charge).toBe(150);
  });

  it("falls back to paying in full below the instalment minimum or for an unknown plan", () => {
    expect(computeEstimate({ ...base, basePrice: 900, plan: "m6" }).plan.id).toBe("full");
    expect(computeEstimate({ ...base, plan: "m24" }).plan.id).toBe("full");
  });
});
