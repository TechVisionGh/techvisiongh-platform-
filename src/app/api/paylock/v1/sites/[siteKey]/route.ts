import { z } from "zod";
import { db } from "@/lib/db";
import { apiAgency, apiError, apiOk, ownedSite } from "@/lib/paylock/api";
import { siteState } from "@/lib/paylock/service";
import { siteView } from "@/lib/paylock/view";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ siteKey: string }> };

const Change = z.object({
  override: z.enum(["AUTO", "FORCE_UNLOCK", "FORCE_LOCK"]).optional(),
  graceDays: z.int().min(1).max(60).optional(),
  warnDays: z.int().min(0).max(30).optional(),
  client: z.object({ email: z.email().max(190).optional(), phone: z.string().trim().max(30).optional() }).optional(),
}).strict();

export async function GET(req: Request, ctx: Ctx) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const site = await ownedSite(a.agency.id, (await ctx.params).siteKey);
  if (!site) return apiError(404, "No site with that key in your account.");
  return apiOk({ site: siteView(site, siteState(site)) });
}

/** Change lock settings, e.g. FORCE_UNLOCK for an agreed extension. */
export async function PATCH(req: Request, ctx: Ctx) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const site = await ownedSite(a.agency.id, (await ctx.params).siteKey);
  if (!site) return apiError(404, "No site with that key in your account.");
  const parsed = Change.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Some details are missing or wrong.", z.flattenError(parsed.error).fieldErrors);
  const c = parsed.data;
  const graceDays = c.graceDays ?? site.graceDays;
  await db.paylockSite.update({
    where: { id: site.id },
    data: {
      override: c.override, graceDays: c.graceDays, warnDays: c.warnDays != null ? Math.min(c.warnDays, graceDays) : undefined,
      clientEmail: c.client?.email, clientPhone: c.client?.phone,
    },
  });
  const fresh = (await ownedSite(a.agency.id, site.siteKey))!;
  return apiOk({ site: siteView(fresh, siteState(fresh)) });
}
