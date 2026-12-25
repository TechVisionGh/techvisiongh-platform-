import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getSession } from "@/lib/auth";
import { maskEmail } from "@/lib/email-code";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { resendCodeAction, verifyEmailAction } from "../actions";

export const metadata = pageMetadata({ title: "Confirm your email", description: "Confirm your email address.", path: "/academy/verify-email", noindex: true });

export default async function VerifyEmail({ searchParams }: { searchParams: Promise<{ next?: string; sent?: string }> }) {
  const { next = "/academy/dashboard", sent } = await searchParams;
  const s = await getSession();
  if (!s || s.user.role !== "LEARNER") redirect(`/academy/sign-in?next=${encodeURIComponent(next)}`);
  if (s.user.emailVerifiedAt) redirect(next.startsWith("/academy") ? next : "/academy/dashboard");
  return (
    <AccountShell title="Confirm your email" intro={<>We {sent ? "sent" : "will send"} a 6-digit code to {maskEmail(s.user.email)}. It expires in 10 minutes. Check your spam folder if it does not arrive.</>}>
      <ActionForm action={verifyEmailAction} submit="Confirm" labels={{ code: "Code" }}>
        <input type="hidden" name="next" value={next} />
        <Input f={{ name: "code", label: "6-digit code", autoComplete: "one-time-code", inputMode: "numeric", required: true }} />
      </ActionForm>
      <div className="mt-8 border-t border-line pt-6">
        <ActionForm action={resendCodeAction} submit="Send a new code" idPrefix="r-"><p className="text-muted">Did not get it, or it expired?</p></ActionForm>
      </div>
    </AccountShell>
  );
}
