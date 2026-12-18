import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { EMAIL_CODE_MINUTES, emailConfigured, maskEmail } from "@/lib/email-code";
import { smtpAccount } from "@/lib/mail";
import { logoutAction, mfaVerifyAction, sendEmailCodeAction } from "../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";
import { MailPasswordForm } from "@/components/admin/MailPasswordForm";

export const metadata = { title: "Two-step sign-in" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.user.mfaEnabled) redirect("/admin/mfa/setup");
  if (s.mfaPassed) redirect("/admin");
  const { sent } = await searchParams;
  const ready = await emailConfigured();
  const account = smtpAccount();
  return (
    <AuthShell title="Enter your sign-in code">
      <p className="mb-6" role={sent ? "status" : undefined}>
        {sent
          ? `We emailed a 6-digit code to ${maskEmail(s.user.email)}. It expires in ${EMAIL_CODE_MINUTES} minutes. Check your spam folder if it has not arrived.`
          : `We send a 6-digit code to ${maskEmail(s.user.email)}. Press Email me a code, then enter it below.`}
      </p>
      {!ready && account && (
        <section aria-labelledby="fix-mail" className="mb-6 border-b border-line pb-6">
          <h2 id="fix-mail" className="font-sans text-lg font-semibold">Email sending needs the Gmail app password</h2>
          <div className="mt-3"><MailPasswordForm account={account} /></div>
        </section>
      )}
      <ActionForm action={mfaVerifyAction} submit="Verify" idPrefix="v-">
        <Input f={{ name: "code", label: "6-digit code from the email", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
      </ActionForm>
      <div className="mt-6 border-t border-line pt-6">
        <ActionForm action={sendEmailCodeAction} submit={sent ? "Send a new code" : "Email me a code"} idPrefix="s-">
          <input type="hidden" name="purpose" value="signin" />
        </ActionForm>
      </div>
      <form action={logoutAction} className="mt-6"><button className="btn-quiet">Cancel and sign out</button></form>
    </AuthShell>
  );
}
