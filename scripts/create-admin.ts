/**
 * Creates the first administrator account.
 * Usage: npm run create-admin -- you@example.com "Your Name"
 * The password is read from the ADMIN_PASSWORD environment variable, or a strong one is generated and printed once.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const db = new PrismaClient();

async function main() {
  const [email, name] = process.argv.slice(2);
  if (!email || !name) throw new Error('Usage: npm run create-admin -- email "Full Name"');
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(15).toString("base64url");
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
  const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) throw new Error("An account with that email already exists.");
  await db.user.create({ data: { email: email.toLowerCase(), name, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`Administrator created for ${email}.`);
  if (generated) console.log(`Temporary password (shown once, change it after signing in): ${password}`);
  console.log("At first sign-in you will set up two-step sign-in with an authenticator app.");
}

main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => db.$disconnect());
