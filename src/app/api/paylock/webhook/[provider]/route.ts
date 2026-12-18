import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bridgeSignatureState, callbackTransactionId } from "@/lib/paylock/bridge";
import { paystackReference, paystackSignatureOk } from "@/lib/paylock/paystack";
import { agencyGateway } from "@/lib/paylock/providers";
import { settlePayment } from "@/lib/paylock/service";

/**
 * Gateways call this when a payment finishes. The signature is checked with the keys of the company
 * the payment belongs to, and the payment is confirmed only by asking that gateway (settlePayment),
 * never from what the callback says.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  if (provider !== "bridge" && provider !== "paystack") return new NextResponse(null, { status: 404 });
  const raw = (await req.text()).slice(0, 65_536);
  const ref = provider === "bridge" ? callbackTransactionId(raw) : paystackReference(raw);
  if (!ref) return new NextResponse(null, { status: 200 }); // not ours: acknowledge and ignore

  const payment = await db.paylockPayment.findUnique({ where: { providerRef: ref }, include: { site: { include: { agency: true } } } });
  if (!payment || payment.provider !== provider) return new NextResponse(null, { status: 200 });
  const g = agencyGateway(payment.site.agency);
  if (!g || g.provider !== provider) return new NextResponse(null, { status: 200 });

  if (g.provider === "bridge") {
    const sig = bridgeSignatureState(raw, req.headers.get("x-thebridge-timestamp"), req.headers.get("x-thebridge-signature"), Date.now() / 1000, g.creds.secret);
    if (sig === "bad") return new NextResponse(null, { status: 401 });
  } else if (!paystackSignatureOk(raw, req.headers.get("x-paystack-signature"), g.secretKey)) {
    return new NextResponse(null, { status: 401 });
  }
  await settlePayment(ref).catch(() => null);
  return new NextResponse(null, { status: 200 });
}
