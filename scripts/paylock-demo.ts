/**
 * Creates a demo PayLock agency and site so the lock can be tried end to end.
 *   npx tsx scripts/paylock-demo.ts [domain] [state]
 * state: ok | warn | locked (default locked). Prints the snippet to paste.
 */
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";

const db = new PrismaClient();
const DAY = 86_400_000;

async function main() {
  const domain = process.argv[2] ?? "localhost";
  const state = process.argv[3] ?? "locked";
  const overdueDays = state === "locked" ? 10 : state === "warn" ? 3 : -5;
  const now = Date.now();

  const agency = await db.paylockAgency.upsert({
    where: { slug: "tech-vision-gh" },
    update: {},
    create: { slug: "tech-vision-gh", name: "Tech Vision GH", email: "hello@techvisiongh.com" },
  });
  const site = await db.paylockSite.create({
    data: {
      agencyId: agency.id,
      siteKey: `pl_${randomBytes(12).toString("hex")}`,
      name: "Demo Bakery website",
      domain,
      clientName: "Demo Bakery Ltd",
      clientPhone: "+233200000000",
      graceDays: 7,
      instalments: {
        create: [
          { label: "Deposit (40%)", amount: 2400, dueAt: new Date(now - 40 * DAY), paidAt: new Date(now - 40 * DAY) },
          { label: "Month 2", amount: 1200, dueAt: new Date(now - overdueDays * DAY) },
          { label: "Month 3", amount: 1200, dueAt: new Date(now + (30 - overdueDays) * DAY) },
          { label: "Month 4", amount: 1200, dueAt: new Date(now + (60 - overdueDays) * DAY) },
        ],
      },
    },
  });
  const base = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  console.log(site.siteKey);
  console.log(`<script src="${base}/api/paylock/lock.js" data-key="${site.siteKey}" defer></script>`);
}

main().finally(() => db.$disconnect());
