import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/** The monthly fee new companies pay, set by Tech Vision GH in Admin, PayLock. Default GHS 100. */
export async function signupFee() {
  const row = await db.setting.findUnique({ where: { key: "paylock:monthlyFee" } }).catch(() => null);
  const v = Number((row?.value as { amount?: unknown } | null)?.amount);
  return v > 0 ? v : 100;
}

export async function setSignupFee(amount: number) {
  await db.setting.upsert({ where: { key: "paylock:monthlyFee" }, update: { value: { amount } }, create: { key: "paylock:monthlyFee", value: { amount } } });
}

/** A unique short name from the company name, e.g. "Acme Web Ltd" -> "acme-web-ltd-3f9a". */
export function slugFor(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "company";
  return `${base}-${randomBytes(2).toString("hex")}`;
}

export const FEE_MONTH_CHOICES = [1, 3, 6, 12] as const;
