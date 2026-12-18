import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { safeEqual } from "@/lib/security";
import { apiKeyHash } from "./secrets";
import { agencyLive } from "./service";

export type ApiAgency = NonNullable<Awaited<ReturnType<typeof db.paylockAgency.findUnique>>>;

/**
 * Checks "Authorization: Bearer plk_live_..." and returns the company it belongs to.
 * 401 for a missing or wrong key, 402 when the monthly fee has lapsed. Keys are stored only as hashes.
 */
export async function apiAgency(req: Request): Promise<{ agency: ApiAgency } | { error: NextResponse }> {
  const m = /^Bearer (plk_live_[A-Za-z0-9_-]{32})$/.exec(req.headers.get("authorization") ?? "");
  if (!m) return { error: apiError(401, "Send your PayLock API key as: Authorization: Bearer plk_live_...") };
  const hash = apiKeyHash(m[1]);
  const agency = await db.paylockAgency.findUnique({ where: { apiKeyHash: hash } });
  if (!agency || !agency.apiKeyHash || !safeEqual(agency.apiKeyHash, hash)) return { error: apiError(401, "This API key is not valid.") };
  if (!agency.active) return { error: apiError(403, "Your PayLock account has been switched off by Tech Vision GH. Your clients' websites stay online. Contact Tech Vision GH.") };
  if (!agencyLive(agency)) {
    return { error: apiError(402, "Your PayLock subscription has lapsed. Your clients' websites stay online; pay the monthly fee to use the API again.") };
  }
  if (req.method !== "GET") {
    const missing = await db.paylockSite.findFirst({ where: { agencyId: agency.id, codeMissingSince: { not: null } }, select: { name: true, domain: true } });
    if (missing) return { error: apiError(423, `The PayLock code was removed from ${missing.name} (${missing.domain}). Changes through the API are paused until it is put back. Reading still works.`) };
  }
  return { agency };
}

export function apiError(status: number, message: string, details?: unknown) {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status, headers: { "Cache-Control": "no-store" } });
}

export const apiOk = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** One site of this company only. Never trust a site key without checking it belongs to the caller. */
export async function ownedSite(agencyId: string, siteKey: string) {
  if (!/^pl_[a-f0-9]{24}$/.test(siteKey)) return null;
  return db.paylockSite.findFirst({ where: { siteKey, agencyId }, include: { agency: true, instalments: { orderBy: { dueAt: "asc" } } } });
}
