import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { computeLockState, type LockResult } from "./state";
import { subscriptionActive } from "./plan";

/**
 * The website's PayLock key is public (it is in the page code), so the pay page shows only what is due.
 * The full plan and the client's name need this private token, which goes only into reminders and dashboards.
 */
export function payToken(siteKey: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return createHmac("sha256", secret).update(`paylock-pay:${siteKey}`).digest("base64url").slice(0, 24);
}

export function privatePayUrl(base: string, siteKey: string) {
  return `${base}/pay/${siteKey}?t=${payToken(siteKey)}`;
}

export function newSiteKey() {
  return `pl_${randomBytes(12).toString("hex")}`;
}

export function newPaymentRef() {
  return `PL-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function loadSite(siteKey: string) {
  if (!/^pl_[a-f0-9]{24}$/.test(siteKey)) return null;
  return db.paylockSite.findUnique({
    where: { siteKey },
    include: { agency: true, instalments: { orderBy: { dueAt: "asc" } } },
  });
}

export function siteState(site: NonNullable<Awaited<ReturnType<typeof loadSite>>>, now = new Date()): LockResult {
  return computeLockState(
    site.instalments.map((i) => ({ id: i.id, label: i.label, amount: Number(i.amount), dueAt: i.dueAt, paidAt: i.paidAt })),
    now,
    { warnDays: site.warnDays, graceDays: site.graceDays, override: site.override },
  );
}

/**
 * Marks a payment as succeeded and applies the money to the oldest unpaid instalments.
 * Safe to call twice for the same reference (webhooks are often repeated).
 */
export async function confirmPayment(providerRef: string) {
  const result = await applyPayment(providerRef);
  if (result?.applied) {
    const site = await db.paylockSite.findUnique({ where: { id: result.payment.siteId }, include: { agency: true, instalments: true } });
    if (site) {
      const { emit } = await import("./events");
      const st = siteState(site);
      void emit(site.agency, "payment.succeeded", { siteKey: site.siteKey, reference: providerRef, amount: Number(result.payment.amount), currency: site.currency, method: result.payment.provider, state: st.state, balance: st.balance });
    }
  }
  return result?.payment ?? null;
}

async function applyPayment(providerRef: string) {
  return db.$transaction(async (tx) => {
    const payment = await tx.paylockPayment.findUnique({ where: { providerRef } });
    if (!payment || payment.status === "succeeded") return payment ? { payment, applied: false } : null;
    await tx.paylockPayment.update({ where: { id: payment.id }, data: { status: "succeeded", confirmedAt: new Date() } });

    // This payment plus any earlier part-payment (credit) clears the oldest instalments it covers.
    const site = await tx.paylockSite.findUniqueOrThrow({ where: { id: payment.siteId } });
    let left = Number(payment.amount) + Number(site.credit);
    const unpaid = await tx.paylockInstalment.findMany({ where: { siteId: payment.siteId, paidAt: null }, orderBy: { dueAt: "asc" } });
    for (const inst of unpaid) {
      const amt = Number(inst.amount);
      if (left + 0.001 < amt) break;
      left -= amt;
      await tx.paylockInstalment.update({ where: { id: inst.id }, data: { paidAt: new Date(), payments: { connect: { id: payment.id } } } });
    }
    await tx.paylockSite.update({ where: { id: site.id }, data: { credit: Math.round(left * 100) / 100 } });
    return { payment, applied: true };
  });
}


/** Is this company's PayLock service running? (Managed: always. Own gateway: monthly fee paid.) */
export function agencyLive(a: { plan: "MANAGED" | "OWN_GATEWAY"; paidUntil: Date | null; active: boolean }, now = new Date()) {
  return subscriptionActive(a.plan, a.paidUntil, now, a.active);
}

/**
 * Asks the gateway about one of our payments and settles it. Called from callbacks, the landing page
 * and the waiting page. The gateway's answer is the only thing that confirms a payment, and it must cover our amount.
 */
export async function settlePayment(providerRef: string) {
  const { providerForPayment } = await import("./providers");
  const payment = await db.paylockPayment.findUnique({ where: { providerRef }, include: { site: { include: { agency: true } } } });
  if (!payment || payment.status !== "pending") return payment;
  const provider = providerForPayment(payment.provider, payment.site.agency);
  if (!provider) return payment;
  const st = await provider.check(providerRef).catch(() => ({ state: "unknown" as const, amount: null }));
  if (st.state === "success" && st.amount != null && st.amount + 0.001 >= Number(payment.amount)) {
    await confirmPayment(providerRef);
  } else if (st.state === "failed" || st.state === "cancelled") {
    await db.paylockPayment.updateMany({ where: { id: payment.id, status: "pending" }, data: { status: "failed" } });
  }
  return db.paylockPayment.findUnique({ where: { providerRef }, include: { site: { include: { agency: true } } } });
}
