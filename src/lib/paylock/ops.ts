import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { extendPaidUntil, type DraftInstalment } from "./plan";
import { newApiKey, sealKeys } from "./secrets";
import { confirmPayment, newPaymentRef, newSiteKey } from "./service";

/**
 * PayLock operations shared by the company API, Tech Vision's admin pages and the company dashboard.
 * Callers check WHO may act (staff, the company owner, or the company's API key) before calling these;
 * every function takes the agencyId and only touches that company's records.
 */

export const SiteInput = z.object({
  name: z.string().trim().min(1, "Enter the website's name").max(120),
  domain: z.string().trim().toLowerCase().max(190).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Use a bare domain such as clientsite.com"),
  clientName: z.string().trim().min(1, "Enter the client's name").max(120),
  clientEmail: z.union([z.literal(""), z.email("Enter a valid email address").max(190)]).default(""),
  clientPhone: z.string().trim().max(30).default(""),
  graceDays: z.coerce.number().int().min(1, "At least 1 day").max(60, "At most 60 days").default(7),
  warnDays: z.coerce.number().int().min(0).max(30).default(0),
});
export type SiteInputT = z.infer<typeof SiteInput>;

export const MAX_SITES_PER_COMPANY = 1000;

export async function createSite(agencyId: string, s: SiteInputT, instalments: DraftInstalment[], enquiryId?: string) {
  if ((await db.paylockSite.count({ where: { agencyId } })) >= MAX_SITES_PER_COMPANY) throw new Error("SITE_LIMIT");
  return db.paylockSite.create({
    data: {
      agencyId, siteKey: newSiteKey(), name: s.name, domain: s.domain,
      clientName: s.clientName, clientEmail: s.clientEmail, clientPhone: s.clientPhone,
      graceDays: s.graceDays, warnDays: Math.min(s.warnDays, s.graceDays), enquiryId,
      instalments: { create: instalments.map((i) => ({ label: i.label, amount: i.amount, dueAt: new Date(`${i.dueAt}T00:00:00Z`), paidAt: i.paid ? new Date() : null })) },
    },
    include: { instalments: { orderBy: { dueAt: "asc" } } },
  });
}

/** Lock settings of one site of this company. Returns false when the site is not theirs. */
export async function updateSiteSettings(agencyId: string, siteKey: string, c: { override?: "AUTO" | "FORCE_UNLOCK" | "FORCE_LOCK"; graceDays?: number; warnDays?: number; clientEmail?: string; clientPhone?: string }) {
  const site = await db.paylockSite.findFirst({ where: { siteKey, agencyId } });
  if (!site) return false;
  const graceDays = c.graceDays ?? site.graceDays;
  await db.paylockSite.update({
    where: { id: site.id },
    data: { override: c.override, graceDays: c.graceDays, warnDays: c.warnDays != null ? Math.min(c.warnDays, graceDays) : undefined, clientEmail: c.clientEmail, clientPhone: c.clientPhone },
  });
  return true;
}

/** Money received outside PayLock (cash, bank). Clears the oldest instalments. Null when the site is not theirs. */
export async function recordManualPayment(agencyId: string, siteKey: string, amount: number) {
  const site = await db.paylockSite.findFirst({ where: { siteKey, agencyId } });
  if (!site || !(amount > 0) || amount > 10_000_000) return null;
  const ref = newPaymentRef();
  await db.paylockPayment.create({ data: { siteId: site.id, amount, provider: "manual", providerRef: ref } });
  await confirmPayment(ref);
  return ref;
}

export const GatewayInput = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("bridge"), serviceId: z.coerce.number().int().positive("Enter the service ID number"), clientKey: z.string().trim().min(4, "Enter the client key").max(200), secret: z.string().trim().min(8, "Enter the secret key").max(300) }),
  z.object({ provider: z.literal("paystack"), secretKey: z.string().trim().regex(/^sk_(live|test)_[A-Za-z0-9]{20,}$/, "Use your Paystack secret key, which starts with sk_live_") }),
]);

/** Own-gateway companies only. Keys are sealed and never returned. */
export async function saveGatewayKeys(agencyId: string, keys: z.infer<typeof GatewayInput>) {
  const a = await db.paylockAgency.findUnique({ where: { id: agencyId } });
  if (!a || a.plan !== "OWN_GATEWAY") return false;
  await db.paylockAgency.update({ where: { id: agencyId }, data: { gateway: keys.provider, gatewaySecrets: sealKeys(keys) } });
  return true;
}

/** Issues a new API key (the old one stops working). The key is returned once and stored only as a hash. */
export async function issueApiKey(agencyId: string) {
  const k = newApiKey();
  await db.paylockAgency.update({ where: { id: agencyId }, data: { apiKeyHash: k.hash, apiKeyHint: k.hint } });
  return k.key;
}

/** Tech Vision staff only: a company paid its monthly fee. */
export async function recordFee(agencyId: string, amount: number, months: number, method: string, reference: string) {
  return db.$transaction(async (tx) => {
    const a = await tx.paylockAgency.findUniqueOrThrow({ where: { id: agencyId } });
    const coversTo = extendPaidUntil(a.paidUntil, months, new Date());
    await tx.paylockSubscriptionPayment.create({ data: { agencyId, amount, months, method, reference, coversTo } });
    await tx.paylockAgency.update({ where: { id: agencyId }, data: { paidUntil: coversTo } });
    return coversTo;
  });
}

/** Turns zod errors into the { field: message } shape the dashboard forms show. */
export function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Tech Vision GH's own company on the managed plan, created the first time it is needed. */
export async function managedCompany() {
  const found = await db.paylockAgency.findFirst({ where: { plan: "MANAGED", active: true }, orderBy: { createdAt: "asc" } });
  if (found) return found;
  return db.paylockAgency.create({ data: { slug: "tech-vision-gh", name: "Tech Vision GH", email: process.env.NOTIFY_EMAIL || "hello@techvisiongh.com", plan: "MANAGED" } });
}
