import { NextResponse } from "next/server";
import { bridgeCreds, bridgeSignatureState } from "@/lib/paylock/bridge";
import { paystackSignatureOk } from "@/lib/paylock/paystack";
import { confirmCoursePayment } from "@/lib/academy/payments";
import { rateLimit } from "@/lib/security";

const REF = /^AC-[A-Z2-9]{14}$/;

function referenceIn(raw: string) {
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    const d = (j.response_data ?? j.data ?? j) as Record<string, unknown>;
    const ref = String(d.transaction_id ?? d.reference ?? j.transaction_id ?? "");
    return REF.test(ref) ? ref : null;
  } catch {
    return null;
  }
}

/**
 * Gateways call this when a course payment finishes. The signature is checked, then the payment is
 * confirmed by asking the gateway itself; the callback's own claims are never trusted.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  await (await import("@/lib/stored-keys")).ensureKeysLoaded();
  const { provider } = await ctx.params;
  if (provider !== "bridge" && provider !== "paystack") return new NextResponse(null, { status: 404 });
  if (!(await rateLimit("academy-webhook", 300, 3600))) return new NextResponse(null, { status: 429 });
  const raw = (await req.text()).slice(0, 65_536);
  const ref = referenceIn(raw);
  if (!ref) return new NextResponse(null, { status: 200 });
  if (provider === "bridge") {
    const sig = bridgeSignatureState(raw, req.headers.get("x-thebridge-timestamp"), req.headers.get("x-thebridge-signature"), Date.now() / 1000, bridgeCreds()?.secret);
    if (sig === "bad") return new NextResponse(null, { status: 401 });
  } else {
    const key = process.env.ACADEMY_PAYSTACK_SECRET_KEY;
    if (!key || !paystackSignatureOk(raw, req.headers.get("x-paystack-signature"), key)) return new NextResponse(null, { status: 401 });
  }
  await confirmCoursePayment(ref).catch(() => null);
  return new NextResponse(null, { status: 200 });
}
