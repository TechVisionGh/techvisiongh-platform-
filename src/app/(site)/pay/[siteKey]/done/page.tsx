import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { money } from "@/lib/portal";
import { settlePayment } from "@/lib/paylock/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment status", robots: { index: false, follow: false } };

/** Where Bridge sends the payer back, and where a MoMo payer waits for the prompt. Asks Bridge, never trusts the URL. */
export default async function Done({ params, searchParams }: { params: Promise<{ siteKey: string }>; searchParams: Promise<{ ref?: string; momo?: string }> }) {
  const { siteKey } = await params;
  const { ref = "", momo } = await searchParams;
  const p = await db.paylockPayment.findUnique({ where: { providerRef: ref }, include: { site: true } });
  if (!p || p.site.siteKey !== siteKey) notFound();
  const now = p.status === "pending" ? await settlePayment(ref) : p;
  const status = now?.status ?? "pending";
  const waiting = status === "pending";

  return (
    <div className="shell max-w-xl py-14">
      {waiting && <meta httpEquiv="refresh" content="6" />}
      <h1 className="text-3xl">
        {status === "succeeded" ? "Payment received" : status === "failed" ? "Payment not completed" : momo ? "Check your phone" : "Confirming your payment"}
      </h1>
      <div role="status" className="mt-4 text-lg">
        {status === "succeeded" && <p>Thank you. {money(p.amount, p.site.currency)} was received for {p.site.name}. The website is updated straight away.</p>}
        {status === "failed" && <p>The payment was cancelled or declined. No money was taken. You can try again.</p>}
        {waiting && momo && <p>A Mobile Money prompt for {money(p.amount, p.site.currency)} was sent to your phone. Enter your PIN to approve it. This page updates by itself.</p>}
        {waiting && !momo && <p>We are waiting for the payment company to confirm. This page updates by itself.</p>}
      </div>
      <p className="mt-2 text-sm text-muted">Reference {p.providerRef}</p>
      <p className="mt-8"><Link href={`/pay/${siteKey}`} className="underline">Back to the payment plan</Link></p>
    </div>
  );
}
