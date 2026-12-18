import { apiAgency, apiOk } from "@/lib/paylock/api";
import { openKeys } from "@/lib/paylock/secrets";

export const dynamic = "force-dynamic";

/** The company's plan, subscription and whether its gateway is connected (never the keys). */
export async function GET(req: Request) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  const g = a.agency;
  return apiOk({
    name: g.name, plan: g.plan, gateway: g.plan === "MANAGED" ? "tech-vision-gh" : g.gateway,
    gatewayConnected: g.plan === "MANAGED" ? true : !!openKeys(g.gatewaySecrets),
    monthlyFee: Number(g.monthlyFee), feeCurrency: g.feeCurrency, paidUntil: g.paidUntil, apiKeyEndsWith: g.apiKeyHint,
  });
}
