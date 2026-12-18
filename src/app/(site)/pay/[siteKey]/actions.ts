"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { activeProvider, testModeOn } from "@/lib/paylock/providers";
import { confirmPayment, loadSite, newPaymentRef, siteState } from "@/lib/paylock/service";

/** Starts a payment for what is overdue now, or the next instalment if nothing is overdue. */
export async function startPayment(siteKey: string) {
  if (!(await rateLimit("paylock-pay", 20, 3600))) redirect(`/pay/${siteKey}?error=busy`);
  const site = await loadSite(siteKey);
  if (!site) redirect("/");
  const s = siteState(site);
  const amount = s.overdueAmount > 0 ? s.overdueAmount : (s.nextDue?.amount ?? 0);
  if (amount <= 0) redirect(`/pay/${siteKey}`);

  const provider = activeProvider();
  const reference = newPaymentRef();
  await db.paylockPayment.create({ data: { siteId: site.id, amount, provider: provider.id, providerRef: reference } });
  let url: string;
  try {
    url = await provider.createCheckout({
      reference,
      amount,
      currency: site.currency,
      siteKey,
      description: `${site.name} instalment`,
      customer: { name: site.clientName, email: site.clientEmail, phone: site.clientPhone },
    });
  } catch {
    redirect(`/pay/${siteKey}?error=provider`);
  }
  redirect(url);
}

/** Test checkout only: pretends the provider confirmed the payment. */
export async function simulatePayment(siteKey: string, reference: string) {
  if (!testModeOn()) redirect(`/pay/${siteKey}`);
  const payment = await db.paylockPayment.findUnique({ where: { providerRef: reference }, include: { site: true } });
  if (!payment || payment.site.siteKey !== siteKey || payment.provider !== "test") redirect(`/pay/${siteKey}`);
  await confirmPayment(reference);
  redirect(`/pay/${siteKey}?paid=1`);
}
