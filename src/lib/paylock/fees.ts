import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import { bridgeCreds, bridgeStartCard, bridgeStartMomo, bridgeStatus, type MomoNetwork } from "./bridge";
import { recordFee } from "./ops";
import { testModeOn } from "./providers";

/**
 * Companies pay their monthly PayLock fee online, into Tech Vision GH's own Bridge account.
 * As with client payments, a fee counts only after Bridge confirms it, for at least our amount, once.
 */
export const feeRef = () => `PF-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;

export async function startFeePayment(agency: { id: string; name: string; monthlyFee: unknown }, months: number, method: "momo" | "card", momo?: { number: string; network: MomoNetwork }) {
  const amount = Math.round(Number(agency.monthlyFee) * months * 100) / 100;
  if (!(amount > 0)) return { kind: "error" as const, message: "No fee is set for your account. Contact Tech Vision GH." };
  const ref = feeRef();
  const test = testModeOn();
  const creds = bridgeCreds();
  if (!test && !creds) return { kind: "error" as const, message: "Online payment is not available right now. Contact Tech Vision GH." };
  await db.paylockFeePayment.create({ data: { agencyId: agency.id, providerRef: ref, amount, months, provider: test ? "test" : "bridge" } });
  if (test) return { kind: "redirect" as const, url: `${SITE_URL}/portal/paylock/fee/test?ref=${ref}` };
  const callbackUrl = `${SITE_URL}/api/paylock/webhook/bridge`;
  const description = `PayLock subscription, ${months} month${months > 1 ? "s" : ""}, ${agency.name}`;
  if (method === "momo" && momo) {
    const r = await bridgeStartMomo(creds!, { transactionId: ref, amount, number: momo.number, network: momo.network, name: agency.name, reference: description, callbackUrl });
    if (!r.ok) { await db.paylockFeePayment.update({ where: { providerRef: ref }, data: { status: "failed" } }); return { kind: "error" as const, message: "The Mobile Money prompt could not be sent. Check the number and try again." }; }
    return { kind: "prompt" as const, ref };
  }
  const r = await bridgeStartCard(creds!, { transactionId: ref, amount, reference: description, name: agency.name, callbackUrl, landingPage: `${SITE_URL}/portal/paylock/fee?ref=${ref}` });
  if (!r.ok) { await db.paylockFeePayment.update({ where: { providerRef: ref }, data: { status: "failed" } }); return { kind: "error" as const, message: "The card page could not be opened. Try again or pay by Mobile Money." }; }
  return { kind: "redirect" as const, url: r.url };
}

/** Marks a fee paid exactly once and extends the subscription. */
export async function applyFee(ref: string) {
  const p = await db.paylockFeePayment.findUnique({ where: { providerRef: ref } });
  if (!p || p.status !== "pending") return p;
  const claimed = await db.paylockFeePayment.updateMany({ where: { id: p.id, status: "pending" }, data: { status: "succeeded", confirmedAt: new Date() } });
  if (claimed.count === 1) await recordFee(p.agencyId, Number(p.amount), p.months, p.provider, ref);
  return db.paylockFeePayment.findUnique({ where: { providerRef: ref } });
}

/** Asks Bridge about a fee payment and settles it. */
export async function settleFee(ref: string) {
  const p = await db.paylockFeePayment.findUnique({ where: { providerRef: ref } });
  if (!p || p.status !== "pending" || p.provider !== "bridge") return p;
  const creds = bridgeCreds();
  if (!creds) return p;
  const st = await bridgeStatus(creds, ref).catch(() => ({ state: "unknown" as const, amount: null }));
  if (st.state === "success" && st.amount != null && st.amount + 0.001 >= Number(p.amount)) return applyFee(ref);
  if (st.state === "failed" || st.state === "cancelled") await db.paylockFeePayment.updateMany({ where: { id: p.id, status: "pending" }, data: { status: "failed" } });
  return db.paylockFeePayment.findUnique({ where: { providerRef: ref } });
}
