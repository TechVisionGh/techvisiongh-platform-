import { NextResponse } from "next/server";
import { providerById } from "@/lib/paylock/providers";
import { confirmPayment } from "@/lib/paylock/service";
import { db } from "@/lib/db";

/** Payment providers call this when a payment succeeds or fails. */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await ctx.params;
  const provider = providerById(id);
  if (!provider) return new NextResponse(null, { status: 404 });
  const raw = await req.text();
  const result = await provider.parseWebhook(req, raw).catch(() => null);
  if (!result) return new NextResponse(null, { status: 400 });
  if (result.succeeded) await confirmPayment(result.reference);
  else await db.paylockPayment.updateMany({ where: { providerRef: result.reference, status: "pending" }, data: { status: "failed" } });
  return new NextResponse(null, { status: 200 });
}
