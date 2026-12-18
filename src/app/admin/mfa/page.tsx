import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { EMAIL_CODE_MINUTES, maskEmail } from "@/lib/email-code";
import { logoutAction, mfaVerifyAction, sendEmailCodeAction } from "../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Two-step sign-in" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.user.mfaEnabled) redirect("/admin/mfa/setup");
  if (s.mfaPassed) redirect("/admin");
  const { sent } = await searchParams;
  const byEmail = s.user.mfaMethod === "email";
  return (
    <AuthShell title="Enter your sign-in code">
      {byEmail && (
        <p className="mb-6" role={sent ? "status" : undefined}>
          {sent
            ? `We emailed a 6-digit code to ${maskEmail(s.user.email)}. It expires in ${EMAIL_CODE_MINUTES} minutes. Check your spam folder if it has not arrived.`
            : `Send a 6-digit code to ${maskEmail(s.user.email)}, then enter it below.`}
        </p>
      )}
      <ActionForm action={mfaVerifyAction} submit="Verify" idPrefix="v-">
        <Input f={{ name: "code", label: byEmail ? "6-digit code from the email" : "6-digit code from your authenticator app", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
      </ActionForm>
      {byEmail && (
        <div className="mt-6 border-t border-line pt-6">
          <ActionForm action={sendEmailCodeAction} submit={sent ? "Send a new code" : "Email me a code"} idPrefix="s-">
            <input type="hidden" name="purpose" value="signin" />
          </ActionForm>
        </div>
      )}
      <form action={logoutAction} className="mt-6"><button className="btn-quiet">Cancel and sign out</button></form>
    </AuthShell>
  );
}
