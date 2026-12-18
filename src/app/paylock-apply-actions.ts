"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, hashPassword, passwordProblems } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { emailConfigured, sendEmailCode } from "@/lib/email-code";
import { rateLimit } from "@/lib/security";
import { fieldErrors } from "@/lib/paylock/ops";
import { signupFee, slugFor } from "@/lib/paylock/signup";
import type { AdminState } from "@/app/admin/actions";

const Apply = z.object({
  companyName: z.string().trim().min(2, "Enter your company's name").max(120),
  contactName: z.string().trim().min(2, "Enter your name").max(120),
  email: z.email("Enter a valid email address").max(190).transform((e) => e.toLowerCase()),
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,16}$/, "Enter a phone number, such as 024 123 4567"),
  website: z.string().trim().max(190).optional().default(""),
  password: z.string(),
  agree: z.literal("on", { error: "Please agree to the terms to continue" }),
});

/**
 * A company applies for PayLock. Creates its portal account and company (switched on only after the
 * email is confirmed and the first month is paid), signs it in, and sends the email code.
 */
export async function applyForPaylock(_: AdminState, fd: FormData): Promise<AdminState> {
  if (String(fd.get("fax") ?? "") !== "") return { ok: true, message: "Thank you." }; // filled only by bots
  const values: Record<string, string> = Object.fromEntries(["companyName", "contactName", "email", "phone", "website"].map((k) => [k, String(fd.get(k) ?? "")]));
  values.agree = fd.get("agree") === "on" ? "on" : "off";
  // Typos are not punished: 30 tries an hour; only finished applications are limited (5 an hour per connection).
  if (!(await rateLimit("paylock-apply-try", 30, 3600))) return { ok: false, message: "Too many tries from this connection. Please try again in an hour.", values };
  const p = Apply.safeParse({ ...values, password: String(fd.get("password") ?? ""), agree: fd.get("agree") ?? undefined });
  const errors: Record<string, string> = p.success ? {} : fieldErrors(p.error);
  const pw = passwordProblems(String(fd.get("password") ?? ""));
  if (pw.length) errors.password = pw.join(" ");
  if (!p.success || Object.keys(errors).length) return { ok: false, message: "Please correct the highlighted fields.", errors, values };
  if (!(await emailConfigured())) return { ok: false, message: "Online applications are not available right now. Please contact Tech Vision GH through the contact page.", values };
  if (await db.user.findUnique({ where: { email: p.data.email } })) {
    return { ok: false, message: "That email already has an account. Sign in to the client portal instead, or use another email.", errors: { email: "Already registered" }, values };
  }
  if (!(await rateLimit("paylock-apply", 5, 3600))) return { ok: false, message: "Too many applications from this connection. Please try again in an hour.", values };
  const d = p.data;
  const [passwordHash, monthlyFee] = await Promise.all([hashPassword(d.password), signupFee()]);
  // Both or neither: no half-made accounts.
  const { user, agency } = await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email: d.email, name: d.contactName, role: "CLIENT", passwordHash } });
    const agency = await tx.paylockAgency.create({
      data: { slug: slugFor(d.companyName), name: d.companyName, email: d.email, phone: d.phone, plan: "OWN_GATEWAY", selfSignup: true, monthlyFee, ownerUserId: user.id },
    });
    return { user, agency };
  });
  await audit(user.id, "paylock.applied", "paylockAgency", agency.id, `${d.companyName} ${d.website}`.slice(0, 300));
  const session = await createSession(user.id, false);
  await sendEmailCode(session, d.email, "verify");
  redirect("/portal/paylock/verify");
}
