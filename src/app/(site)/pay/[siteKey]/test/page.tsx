import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { testModeOn } from "@/lib/paylock/providers";
import { money } from "@/lib/portal";
import { simulatePayment } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Test checkout", robots: { index: false, follow: false } };

export default async function TestCheckout({ params, searchParams }: { params: Promise<{ siteKey: string }>; searchParams: Promise<{ ref?: string }> }) {
  if (!testModeOn()) notFound();
  const { siteKey } = await params;
  const { ref = "" } = await searchParams;
  const payment = await db.paylockPayment.findUnique({ where: { providerRef: ref }, include: { site: true } });
  if (!payment || payment.site.siteKey !== siteKey) notFound();
  const confirm = simulatePayment.bind(null, siteKey, ref);
  return (
    <div className="shell max-w-xl py-14">
      <p role="note" className="rounded-lg border p-4">Test mode. No real money moves. This page stands in for the Bridge checkout.</p>
      <h1 className="mt-6 text-3xl">Pay {money(payment.amount, payment.site.currency)}</h1>
      <p className="mt-2">Reference {payment.providerRef}</p>
      <form action={confirm} className="mt-6"><button className="rounded-lg border px-5 py-3 font-semibold">Simulate successful payment</button></form>
    </div>
  );
}
