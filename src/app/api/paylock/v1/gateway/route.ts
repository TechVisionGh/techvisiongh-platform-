import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { apiAgency, apiError, apiOk } from "@/lib/paylock/api";
import { sealKeys } from "@/lib/paylock/secrets";

export const dynamic = "force-dynamic";

/**
 * Own-gateway companies save their own Bridge or Paystack keys. They are sealed (AES-256-GCM)
 * and never returned. Their clients' money then goes straight to their account.
 */
const Keys = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("bridge"), serviceId: z.int().positive(), clientKey: z.string().trim().min(4).max(200), secret: z.string().trim().min(8).max(300) }),
  z.object({ provider: z.literal("paystack"), secretKey: z.string().trim().regex(/^sk_(live|test)_[A-Za-z0-9]{20,}$/, "Use your Paystack secret key (sk_live_...)") }),
]);

export async function PUT(req: Request) {
  const a = await apiAgency(req);
  if ("error" in a) return a.error;
  if (a.agency.plan !== "OWN_GATEWAY") return apiError(409, "Your plan uses Tech Vision GH's gateway. Contact us to switch to your own.");
  if (!(await rateLimit(`paylock-gw:${a.agency.id}`, 10, 3600))) return apiError(429, "Too many attempts. Try again later.");
  const parsed = Keys.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(400, "Those keys are not in the right format.", z.flattenError(parsed.error).fieldErrors);
  await db.paylockAgency.update({ where: { id: a.agency.id }, data: { gateway: parsed.data.provider, gatewaySecrets: sealKeys(parsed.data) } });
  return apiOk({ saved: true, provider: parsed.data.provider });
}
