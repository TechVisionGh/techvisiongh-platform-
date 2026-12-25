import "server-only";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import { notify } from "@/lib/mail";
import { bridgeCreds, bridgeStartCard, bridgeStartMomo, bridgeStatus, normaliseGhNumber, type MomoNetwork } from "@/lib/paylock/bridge";
import { paystackStart, paystackStatus } from "@/lib/paylock/paystack";
import { testModeOn } from "@/lib/paylock/providers";
import { paymentReference } from "./codes";
import { ACADEMY, grantEnrollment } from "./core";

/**
 * Course payments go to Tech Vision GH's own account: TheBridge (BRIDGE_* settings) or Paystack
 * (ACADEMY_PAYSTACK_SECRET_KEY). Nothing is charged until one of them is set in the hosting settings.
 * Access is granted only after the gateway itself confirms the payment, never from the browser.
 */
export function academyGateway(): "bridge" | "paystack" | "test" | null {
  if (testModeOn()) return "test";
  if (bridgeCreds()) return "bridge";
  if (process.env.ACADEMY_PAYSTACK_SECRET_KEY) return "paystack";
  return null;
}

export type PayStart = { kind: "redirect"; url: string } | { kind: "prompt"; reference: string } | { kind: "error"; message: string };

export async function startCoursePayment(o: {
  user: { id: string; name: string; email: string };
  course: { id: string; slug: string; title: string };
  amountPesewas: number;
  method: "card" | "momo";
  momo?: { number: string; network: MomoNetwork };
}): Promise<PayStart> {
  const gw = academyGateway();
  if (!gw) return { kind: "error", message: "Online payment is not switched on yet." };
  const reference = paymentReference();
  await db.coursePayment.create({ data: { reference, userId: o.user.id, courseId: o.course.id, amountPesewas: o.amountPesewas, provider: gw } });
  const cedis = o.amountPesewas / 100;
  const back = `${SITE_URL}/academy/payment?ref=${encodeURIComponent(reference)}`;
  const description = `${ACADEMY}: ${o.course.title}`.slice(0, 100);
  if (gw === "test") return { kind: "redirect", url: `${SITE_URL}/academy/payment?ref=${encodeURIComponent(reference)}&test=1` };
  if (gw === "paystack") {
    const r = await paystackStart(process.env.ACADEMY_PAYSTACK_SECRET_KEY!, { reference, amount: cedis, email: o.user.email, callbackUrl: back, description });
    return r.ok ? { kind: "redirect", url: r.url } : fail(reference, r.message);
  }
  const c = bridgeCreds()!;
  const callbackUrl = `${SITE_URL}/api/academy/payment/bridge`;
  if (o.method === "momo" && o.momo) {
    const r = await bridgeStartMomo(c, { transactionId: reference, amount: cedis, number: o.momo.number, network: o.momo.network, name: o.user.name, reference: description, callbackUrl });
    return r.ok ? { kind: "prompt", reference } : fail(reference, r.message);
  }
  const r = await bridgeStartCard(c, { transactionId: reference, amount: cedis, reference: description, name: o.user.name, callbackUrl, landingPage: back });
  return r.ok ? { kind: "redirect", url: r.url } : fail(reference, r.message);
}

async function fail(reference: string, message: string): Promise<PayStart> {
  await db.coursePayment.update({ where: { reference }, data: { status: "FAILED" } });
  console.error("academy payment start failed", message);
  return { kind: "error", message: "The payment could not be started. Please try again in a few minutes." };
}

/**
 * Asks the gateway what happened to a payment and, if it succeeded for the full amount, enrols the student.
 * Safe to call any number of times (return page, webhook, retries): only the first success enrols.
 */
export async function confirmCoursePayment(reference: string, testOutcome?: "success" | "failed") {
  const p = await db.coursePayment.findUnique({ where: { reference }, include: { course: true, user: true } });
  if (!p) return null;
  if (p.status === "PAID" || p.status === "FAILED") return p;
  let state: "success" | "failed" | "cancelled" | "pending" | "unknown" = "pending";
  let amount: number | null = null;
  if (p.provider === "test") {
    if (!testModeOn()) return p;
    state = testOutcome ?? "pending";
    amount = p.amountPesewas / 100;
  } else if (p.provider === "paystack" && process.env.ACADEMY_PAYSTACK_SECRET_KEY) {
    ({ state, amount } = await paystackStatus(process.env.ACADEMY_PAYSTACK_SECRET_KEY, reference));
  } else if (p.provider === "bridge" && bridgeCreds()) {
    ({ state, amount } = await bridgeStatus(bridgeCreds()!, reference));
  }
  if (state === "success" && amount !== null && Math.round(amount * 100) >= p.amountPesewas) {
    const won = await db.coursePayment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "PAID", confirmedAt: new Date() } });
    if (won.count === 1) {
      await grantEnrollment(p.userId, p.courseId, "PAID");
      await notify(
        `Payment received: ${p.course.title}`,
        [`Hello ${p.user.name},`, "", `We received GHS ${(p.amountPesewas / 100).toFixed(2)} for ${p.course.title}. You can start learning now:`, `${SITE_URL}/academy/courses/${p.course.slug}`, "", `Payment reference: ${reference}`].join("\n"),
        p.user.email,
      );
    }
  } else if (state === "failed" || state === "cancelled") {
    await db.coursePayment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "FAILED" } });
  }
  return db.coursePayment.findUnique({ where: { reference }, include: { course: true, user: true } });
}

export { normaliseGhNumber };
