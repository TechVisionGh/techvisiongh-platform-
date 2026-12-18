import { redirect } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { maskEmail } from "@/lib/email-code";
import { ResendCodeForm, VerifyEmailForm } from "@/components/paylock/Forms";
import { companyResendCode, companyVerifyEmail } from "../../../paylock-actions";

export const metadata = { title: "Confirm your email" };
export const dynamic = "force-dynamic";

export default async function VerifyPage() {
  const s = await requireClient();
  const a = await db.paylockAgency.findFirst({ where: { ownerUserId: s.userId } });
  if (!a) redirect("/portal");
  if (a.emailVerifiedAt) redirect("/portal/paylock");
  return (
    <div className="max-w-xl">
      <h1 className="text-4xl">Confirm your email</h1>
      <p className="mt-4 text-lg">We sent a 6-digit code to {maskEmail(a.email)}. It works for 10 minutes. Check your spam folder if you cannot see it.</p>
      <div className="mt-8"><VerifyEmailForm action={companyVerifyEmail} /></div>
      <div className="mt-10"><h2 className="text-xl">No email?</h2><div className="mt-4"><ResendCodeForm action={companyResendCode} /></div></div>
    </div>
  );
}
