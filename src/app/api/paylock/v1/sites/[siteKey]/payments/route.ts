import { z } from "zod";
import { apiAgency, apiError, apiOk, ownedSite } from "@/lib/paylock/api";
import { recordManualPayment } from "@/lib/paylock/ops";
import { siteState } from "@/lib/paylock/service";
import { siteView } from "@/lib/paylock/view";

export const dynamic = "force-dynamic";

/** Record money the company received outside PayLock (cash, bank transfer). It clears the oldest instalments. */
const Manual = z.object({ amount: z.number().positive().max(10_000_000) });

export async function POST(req: Request, ctx: { params: Promise<{ siteKey: string }> }) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const { siteKey } = await ctx.params;
  const parsed = Manual.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Send the amount received, in cedis.", z.flattenError(parsed.error).fieldErrors);
  const ref = await recordManualPayment(a.agency.id, siteKey, parsed.data.amount);
  if (!ref) return apiError(404, "No site with that key in your account.");
  const fresh = (await ownedSite(a.agency.id, siteKey))!;
  return apiOk({ reference: ref, site: siteView(fresh, siteState(fresh)) }, 201);
}
