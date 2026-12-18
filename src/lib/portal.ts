import { Prisma } from "@prisma/client";
import { db } from "./db";

/** Loads an enquiry only if it belongs to this client. Every portal read and write goes through this. */
export async function ownedEnquiry(clientUserId: string, reference: string) {
  return db.enquiry.findFirst({
    where: { reference, clientUserId },
    include: {
      invoices: { include: { payments: { orderBy: { paidAt: "asc" } } }, orderBy: { issuedAt: "asc" } },
      messages: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { createdAt: "asc" } },
    },
  });
}

export function invoiceTotals(invoices: { amount: Prisma.Decimal; status: string; currency: string; payments: { amount: Prisma.Decimal }[] }[]) {
  const byCurrency = new Map<string, { billed: number; paid: number }>();
  for (const inv of invoices) {
    if (inv.status === "cancelled") continue;
    const t = byCurrency.get(inv.currency) ?? { billed: 0, paid: 0 };
    t.billed += Number(inv.amount);
    t.paid += inv.payments.reduce((n, p) => n + Number(p.amount), 0);
    byCurrency.set(inv.currency, t);
  }
  return [...byCurrency.entries()].map(([currency, t]) => ({ currency, ...t, balance: Math.max(0, t.billed - t.paid) }));
}

export function money(amount: number | Prisma.Decimal, currency: string) {
  return `${currency} ${Number(amount).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function ticketReference() {
  const d = new Date();
  return `TKT-${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}
