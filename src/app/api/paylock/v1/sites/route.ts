import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { apiAgency, apiError, apiOk } from "@/lib/paylock/api";
import { newSiteKey, siteState } from "@/lib/paylock/service";
import { siteView } from "@/lib/paylock/view";

export const dynamic = "force-dynamic";

const NewSite = z.object({
  name: z.string().trim().min(1).max(120),
  domain: z.string().trim().max(190).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Use a bare domain such as clientsite.com"),
  client: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.email().max(190).optional().default(""),
    phone: z.string().trim().max(30).optional().default(""),
  }),
  graceDays: z.int().min(1).max(60).default(7),
  warnDays: z.int().min(0).max(30).default(0),
  instalments: z.array(z.object({
    label: z.string().trim().min(1).max(60),
    amount: z.number().positive().max(10_000_000),
    dueAt: z.iso.date(),
    paid: z.boolean().optional().default(false),
  })).min(1).max(60),
});

/** GET: this company's sites. POST: register a client site with its instalment plan. */
export async function GET(req: Request) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const sites = await db.paylockSite.findMany({ where: { agencyId: a.agency.id }, include: { instalments: { orderBy: { dueAt: "asc" } } }, orderBy: { createdAt: "desc" }, take: 500 });
  return apiOk({ sites: sites.map((s) => siteView(s, siteState({ ...s, agency: a.agency }))) });
}

export async function POST(req: Request) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  if (!(await rateLimit(`paylock-api:${a.agency.id}`, 300, 3600))) return apiError(429, "Too many requests. Try again later.");
  const parsed = NewSite.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Some details are missing or wrong.", z.flattenError(parsed.error).fieldErrors);
  const b = parsed.data;
  const site = await db.paylockSite.create({
    data: {
      agencyId: a.agency.id, siteKey: newSiteKey(), name: b.name, domain: b.domain.toLowerCase(),
      clientName: b.client.name, clientEmail: b.client.email, clientPhone: b.client.phone,
      graceDays: b.graceDays, warnDays: Math.min(b.warnDays, b.graceDays),
      instalments: { create: b.instalments.map((i) => ({ label: i.label, amount: i.amount, dueAt: new Date(`${i.dueAt}T00:00:00Z`), paidAt: i.paid ? new Date() : null })) },
    },
    include: { instalments: { orderBy: { dueAt: "asc" } } },
  });
  return apiOk({ site: siteView(site, siteState({ ...site, agency: a.agency })) }, 201);
}
