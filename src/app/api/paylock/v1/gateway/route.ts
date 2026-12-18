import { z } from "zod";
import { rateLimit } from "@/lib/security";
import { apiAgency, apiError, apiOk } from "@/lib/paylock/api";
import { GatewayInput, saveGatewayKeys } from "@/lib/paylock/ops";

export const dynamic = "force-dynamic";

/** Own-gateway companies save their Bridge or Paystack keys. Sealed with AES-256-GCM and never returned. */
export async function PUT(req: Request) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  if (a.agency.plan !== "OWN_GATEWAY") return apiError(409, "Your plan uses Tech Vision GH's gateway. Contact us to switch to your own.");
  if (!(await rateLimit(`paylock-gw:${a.agency.id}`, 10, 3600))) return apiError(429, "Too many attempts. Try again later.");
  const parsed = GatewayInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Those keys are not in the right format.", z.flattenError(parsed.error).fieldErrors);
  await saveGatewayKeys(a.agency.id, parsed.data);
  return apiOk({ saved: true, provider: parsed.data.provider });
}
