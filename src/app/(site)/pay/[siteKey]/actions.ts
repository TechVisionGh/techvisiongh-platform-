"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { MOMO_NETWORKS, normaliseGhNumber, type MomoNetwork } from "@/lib/paylock/bridge";
import { providerFor, testModeOn } from "@/lib/paylock/providers";
import { agencyLive, confirmPayment, loadSite, newPaymentRef, siteState } from "@/lib/paylock/service";

/** Starts a payment for what is overdue now, or the next instalment. The amount comes from our records, never the form. */
export async function startPayment(siteKey: string, form: FormData) {
  if (!(await rateLimit("paylock-pay", 10, 3600))) redirect(`/pay/${siteKey}?error=busy`);
  const site = await loadSite(siteKey);
  if (!site || !agencyLive(site.agency)) redirect(`/pay/${siteKey}`);
  const s = siteState(site);
  const amount = s.overdueAmount > 0 ? s.overdueAmount : (s.nextDue?.amount ?? 0);
  if (amount <= 0) redirect(`/pay/${siteKey}`);

  const provider = providerFor(site.agency);
  if (!provider) redirect(`/pay/${siteKey}?error=provider`);

  const method = form.get("method") === "momo" && !provider.hostedChoice ? "momo" : "card";
  let momo: { number: string; network: MomoNetwork } | undefined;
  if (method === "momo") {
    const number = normaliseGhNumber(String(form.get("number") ?? ""));
    const network = String(form.get("network") ?? "") as MomoNetwork;
    if (!number || !(network in MOMO_NETWORKS)) redirect(`/pay/${siteKey}?error=number`);
    momo = { number, network };
  }

  const reference = newPaymentRef();
  await db.paylockPayment.create({ data: { siteId: site.id, amount, provider: provider.id, providerRef: reference } });
  const r = await provider
    .start({ reference, amount, siteKey, description: `${site.name} instalment`, name: site.clientName, email: site.clientEmail || site.agency.email, method, momo })
    .catch(() => ({ kind: "error" as const, message: "no answer" }));

  if (r.kind === "error") {
    await db.paylockPayment.update({ where: { providerRef: reference }, data: { status: "failed" } });
    redirect(`/pay/${siteKey}?error=provider`);
  }
  if (r.kind === "redirect") redirect(r.url);
  redirect(`/pay/${siteKey}/done?ref=${encodeURIComponent(reference)}&momo=1`);
}

/** Test checkout only: pretends the provider confirmed the payment. */
export async function simulatePayment(siteKey: string, reference: string) {
  if (!testModeOn()) redirect(`/pay/${siteKey}`);
  const payment = await db.paylockPayment.findUnique({ where: { providerRef: reference }, include: { site: true } });
  if (!payment || payment.site.siteKey !== siteKey || payment.provider !== "test") redirect(`/pay/${siteKey}`);
  await confirmPayment(reference);
  redirect(`/pay/${siteKey}/done?ref=${encodeURIComponent(reference)}`);
}
