import { z } from "zod";
import { db } from "@/lib/db";
import { apiAgency, apiError, apiOk, ownedSite } from "@/lib/paylock/api";
import { confirmPayment, newPaymentRef, siteState } from "@/lib/paylock/service";
import { siteView } from "@/lib/paylock/view";

export const dynamic = "force-dynamic";

/** Record money the company received outside PayLock (cash, bank transfer). It clears the oldest instalments. */
const Manual = z.object({ amount: z.number().positive().max(10_000_000), note: z.string().trim().max(120).optional() });

export async function POST(req: Request, ctx: { params: Promise<{ siteKey: string }> }) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const site = await ownedSite(a.agency.id, (await ctx.params).siteKey);
  if (!site) return apiError(404, "No site with that key in your account.");
  const parsed = Manual.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Send the amount received, in cedis.", z.flattenError(parsed.error).fieldErrors);
  const ref = newPaymentRef();
  await db.paylockPayment.create({ data: { siteId: site.id, amount: parsed.data.amount, provider: "manual", providerRef: ref } });
  await confirmPayment(ref);
  const fresh = (await ownedSite(a.agency.id, site.siteKey))!;
  return apiOk({ reference: ref, site: siteView(fresh, siteState(fresh)) }, 201);
}
