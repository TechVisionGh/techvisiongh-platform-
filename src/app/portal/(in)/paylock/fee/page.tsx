import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompanyPage } from "@/lib/paylock/company";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { settleFee } from "@/lib/paylock/fees";

export const metadata = { title: "PayLock payment" };
export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** After paying the fee: asks Bridge, never trusts the address. Refreshes while waiting. */
export default async function FeeStatus({ searchParams }: { searchParams: Promise<{ ref?: string; momo?: string }> }) {
  const { s } = await requireCompanyPage();
  const { ref = "", momo } = await searchParams;
  const p = await db.paylockFeePayment.findFirst({ where: { providerRef: ref, agency: { ownerUserId: s.userId } }, include: { agency: true } });
  if (!p) notFound();
  const now = p.status === "pending" ? await settleFee(ref) : p;
  const status = now?.status ?? "pending";
  const agency = await db.paylockAgency.findUnique({ where: { id: p.agencyId } });
  return (
    <div className="max-w-xl">
      {status === "pending" && <meta httpEquiv="refresh" content="6" />}
      <h1 className="text-4xl">{status === "succeeded" ? "Payment received" : status === "failed" ? "Payment not completed" : momo ? "Check your phone" : "Confirming your payment"}</h1>
      <div role="status" className="mt-4 text-lg">
        {status === "succeeded" && <p>Thank you. {money(p.amount, "GHS")} was received. PayLock is active until {agency?.paidUntil ? fmt(agency.paidUntil) : "the end of the period"}.</p>}
        {status === "failed" && <p>The payment was cancelled or declined. No money was taken. You can try again.</p>}
        {status === "pending" && momo && <p>A Mobile Money prompt for {money(p.amount, "GHS")} was sent to your phone. Enter your PIN to approve it. This page updates by itself.</p>}
        {status === "pending" && !momo && <p>We are waiting for the payment to be confirmed. This page updates by itself.</p>}
      </div>
      <p className="mt-2 text-sm text-muted">Reference {p.providerRef}</p>
      <p className="mt-8"><Link href="/portal/paylock" className="btn btn-primary">{status === "succeeded" ? "Continue to PayLock" : "Back to PayLock"}</Link></p>
    </div>
  );
}
