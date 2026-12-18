import "server-only";
import { db } from "@/lib/db";
import { feeReminderKind } from "./plan";
import { siteState } from "./service";

/** PayLock numbers and to-do items for the admin home page and menu. */
export async function paylockOverview(now = new Date()) {
  const [sites, companies, wantPlans] = await Promise.all([
    db.paylockSite.findMany({ include: { agency: true, instalments: true } }),
    db.paylockAgency.findMany({ where: { plan: "OWN_GATEWAY", active: true } }),
    // Requests that asked to pay in instalments, are moving forward, and have no plan yet.
    db.enquiry.findMany({
      where: { paymentPreference: { contains: "nstalment" }, status: { in: ["QUOTED", "ACCEPTED", "IN_PROGRESS", "DELIVERED"] } },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, reference: true, name: true, businessName: true, projectType: true },
    }),
  ]);
  const withPlan = new Set(sites.map((s) => s.enquiryId).filter(Boolean));
  const states = sites.map((s) => ({ s, st: siteState(s, now) }));
  return {
    websites: sites.length,
    paused: states.filter((x) => x.st.state === "locked").map((x) => ({ name: x.s.name, href: `/admin/paylock/${x.s.agency.slug}/${x.s.siteKey}` })),
    late: states.filter((x) => x.st.state === "warn").length,
    codeMissing: sites.filter((s) => s.codeMissingSince).map((s) => ({ name: s.name, domain: s.domain, href: `/admin/paylock/${s.agency.slug}/${s.siteKey}` })),
    feesDue: companies.filter((a) => feeReminderKind(a.paidUntil, now) !== null || !a.paidUntil).map((a) => ({ name: a.name, href: `/admin/paylock/${a.slug}`, paidUntil: a.paidUntil })),
    needPlan: wantPlans.filter((e) => !withPlan.has(e.id)).slice(0, 10),
  };
}
