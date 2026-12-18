import { NextResponse } from "next/server";
import { bridgeSignatureState, callbackTransactionId } from "@/lib/paylock/bridge";
import { settlePayment } from "@/lib/paylock/service";

/**
 * Bridge calls this when a payment finishes. A bad signature is refused; either way the payment is
 * confirmed only by asking Bridge for its status (settlePayment), never from what the callback says.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  if (provider !== "bridge") return new NextResponse(null, { status: 404 });
  const raw = (await req.text()).slice(0, 65_536);
  if (bridgeSignatureState(raw, req.headers.get("x-thebridge-timestamp"), req.headers.get("x-thebridge-signature")) === "bad") {
    return new NextResponse(null, { status: 401 });
  }
  const ref = callbackTransactionId(raw);
  if (ref) await settlePayment(ref).catch(() => null);
  return new NextResponse(null, { status: 200 });
}
