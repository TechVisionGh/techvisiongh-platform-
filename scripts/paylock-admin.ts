/**
 * PayLock admin commands for Tech Vision GH staff (until the dashboard pages are built).
 *
 *   npx tsx scripts/paylock-admin.ts add-company <slug> "<name>" <email> <MANAGED|OWN_GATEWAY> [monthlyFee]
 *   npx tsx scripts/paylock-admin.ts new-key <slug>              (prints the key ONCE; the old key stops working)
 *   npx tsx scripts/paylock-admin.ts record-fee <slug> <amount> <months> [method] [reference]
 *   npx tsx scripts/paylock-admin.ts list
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";

const db = new PrismaClient();
const [cmd, ...args] = process.argv.slice(2);

function extend(paidUntil: Date | null, months: number, now: Date) {
  const d = new Date(paidUntil && paidUntil > now ? paidUntil : now);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) d.setUTCDate(0);
  return d;
}

async function main() {
  if (cmd === "add-company") {
    const [slug, name, email, plan = "MANAGED", fee = "0"] = args;
    if (!slug || !name || !email || !["MANAGED", "OWN_GATEWAY"].includes(plan)) throw new Error("Usage: add-company <slug> <name> <email> <MANAGED|OWN_GATEWAY> [monthlyFee]");
    const a = await db.paylockAgency.create({ data: { slug, name, email, plan: plan as "MANAGED" | "OWN_GATEWAY", monthlyFee: Number(fee) } });
    console.log(`Added ${a.name} (${a.plan}). Next: new-key ${slug}${plan === "OWN_GATEWAY" ? `, then record-fee ${slug} ${fee} 1` : ""}`);
  } else if (cmd === "new-key") {
    const key = `plk_live_${randomBytes(24).toString("base64url")}`;
    const a = await db.paylockAgency.update({
      where: { slug: args[0] },
      data: { apiKeyHash: createHash("sha256").update(key).digest("hex"), apiKeyHint: key.slice(-6) },
    });
    console.log(`API key for ${a.name} (shown once, store it safely; any old key no longer works):\n${key}`);
  } else if (cmd === "record-fee") {
    const [slug, amount, months, method = "", reference = ""] = args;
    const a = await db.paylockAgency.findUniqueOrThrow({ where: { slug } });
    const coversTo = extend(a.paidUntil, Number(months), new Date());
    await db.$transaction([
      db.paylockSubscriptionPayment.create({ data: { agencyId: a.id, amount: Number(amount), months: Number(months), method, reference, coversTo } }),
      db.paylockAgency.update({ where: { id: a.id }, data: { paidUntil: coversTo } }),
    ]);
    console.log(`${a.name} is paid up to ${coversTo.toDateString()}.`);
  } else if (cmd === "list") {
    for (const a of await db.paylockAgency.findMany({ include: { _count: { select: { sites: true } } } })) {
      console.log(`${a.slug}\t${a.plan}\t${a._count.sites} sites\tfee ${a.monthlyFee} ${a.feeCurrency}\tpaid until ${a.paidUntil?.toDateString() ?? "-"}\tkey …${a.apiKeyHint || "none"}`);
    }
  } else {
    console.log("Commands: add-company, new-key, record-fee, list");
  }
}
main().finally(() => db.$disconnect());
