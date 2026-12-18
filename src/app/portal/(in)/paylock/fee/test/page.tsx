import { notFound, redirect } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { requireCompanyPage } from "@/lib/paylock/company";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { applyFee } from "@/lib/paylock/fees";
import { testModeOn } from "@/lib/paylock/providers";

export const dynamic = "force-dynamic";

/** Test mode only: stands in for the Bridge checkout. */
export default async function FeeTest({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  if (!testModeOn()) notFound();
  const { s } = await requireCompanyPage();
  const { ref = "" } = await searchParams;
  const p = await db.paylockFeePayment.findFirst({ where: { providerRef: ref, provider: "test", agency: { ownerUserId: s.userId } } });
  if (!p) notFound();
  async function confirm() {
    "use server";
    if (!testModeOn()) return;
    const me = await requireClient();
    const mine = await db.paylockFeePayment.findFirst({ where: { providerRef: ref, provider: "test", agency: { ownerUserId: me.userId } } });
    if (!mine) return;
    await applyFee(ref);
    redirect(`/portal/paylock/fee?ref=${ref}`);
  }
  return (
    <div className="max-w-xl">
      <p role="note" className="border p-4">Test mode. No real money moves.</p>
      <h1 className="mt-6 text-3xl">Pay {money(p.amount, "GHS")}</h1>
      <form action={confirm} className="mt-6"><button className="btn btn-primary">Simulate successful payment</button></form>
    </div>
  );
}
