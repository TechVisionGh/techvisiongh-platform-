import { redirect } from "next/navigation";
import { maskEmail } from "@/lib/email-code";
import { companySession } from "@/lib/paylock/company";
import { ResendCodeForm, VerifyEmailForm } from "@/components/paylock/Forms";
import { companyCheckLoginCode, companySendLoginCode } from "../../../paylock-actions";

export const metadata = { title: "PayLock sign-in code" };
export const dynamic = "force-dynamic";

export default async function CodePage() {
  const { s, agency } = await companySession();
  if (!agency) redirect("/portal");
  if (s.mfaPassed) redirect("/portal/paylock");
  return (
    <div className="max-w-xl">
      <h1 className="text-4xl">One more step</h1>
      <p className="mt-4 text-lg">Your PayLock account controls where your clients&apos; money goes, so each sign-in needs a code sent to {maskEmail(agency.email)}.</p>
      <div className="mt-8"><ResendCodeForm action={companySendLoginCode} label="Email me a sign-in code" /></div>
      <div className="mt-10"><VerifyEmailForm action={companyCheckLoginCode} /></div>
    </div>
  );
}
