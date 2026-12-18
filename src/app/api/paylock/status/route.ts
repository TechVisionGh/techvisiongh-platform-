import { NextResponse } from "next/server";
import { agencyLive, loadSite, siteState } from "@/lib/paylock/service";
import { originAllowed } from "@/lib/paylock/state";
import { SITE_URL } from "@/lib/site";
import { db } from "@/lib/db";
import { shouldRecordCheckIn } from "@/lib/paylock/watch";

export const dynamic = "force-dynamic";

/** Called by the PayLock snippet on a client's site. Never reveals amounts to other domains. */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const origin = req.headers.get("origin");
  const site = await loadSite(key).catch(() => null);
  // Unknown key, or a company whose PayLock subscription has lapsed: never lock the client's site.
  if (!site || !agencyLive(site.agency)) return json({ state: "ok" }, origin);
  if (!originAllowed(origin, site.domain)) return json({ state: "ok" }, origin);

  // A check-in from the code on the client's own website: watching starts from the first one.
  const now = new Date();
  if (origin && site.domain && shouldRecordCheckIn(site.lastSeenAt, now) && !/^https?:\/\/localhost(:|$)/.test(origin)) {
    await db.paylockSite.update({ where: { id: site.id }, data: { lastSeenAt: now, firstSeenAt: site.firstSeenAt ?? now } }).catch(() => null);
  }
  const s = siteState(site);
  return json(
    {
      state: s.state,
      currency: site.currency,
      overdueAmount: s.overdueAmount,
      locksAt: s.locksAt?.toISOString() ?? null,
      payUrl: `${SITE_URL}/pay/${site.siteKey}`,
      agency: site.agency.name,
    },
    origin,
  );
}

function json(body: unknown, origin: string | null) {
  const res = NextResponse.json(body);
  if (origin) res.headers.set("Access-Control-Allow-Origin", origin);
  res.headers.set("Vary", "Origin");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
