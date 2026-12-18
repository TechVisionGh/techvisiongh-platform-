import { redirect } from "next/navigation";
import { getSession, isStaff } from "@/lib/auth";
import { EMAIL_CODE_MINUTES, emailConfigured, maskEmail } from "@/lib/email-code";
import { smtpAccount } from "@/lib/mail";
import { mfaConfirmEmailSetupAction, sendEmailCodeAction } from "../../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";
import { MailPasswordForm } from "@/components/admin/MailPasswordForm";

export const metadata = { title: "Set up two-step sign-in" };
export const dynamic = "force-dynamic";

export default async function MfaSetupPage() {
  const s = await getSession();
  if (!s || !isStaff(s.user.role)) redirect("/admin/login");
  if (s.user.mfaEnabled) redirect("/admin/mfa");
  const ready = await emailConfigured();
  const account = smtpAccount();

  return (
    <AuthShell title="Set up two-step sign-in">
      <p>Each time you sign in, we will email a 6-digit code to <strong>{maskEmail(s.user.email)}</strong>. A code works once and expires after {EMAIL_CODE_MINUTES} minutes.</p>
      <p className="mt-3 text-sm text-muted">Protect that email account with a strong password and Google 2-Step Verification, because anyone who can read it can receive your codes.</p>

      {!ready && (
        <section aria-labelledby="step-mail" className="mt-6 border-t border-line pt-6">
          <h2 id="step-mail" className="font-sans text-lg font-semibold">Step 1: let the site send email</h2>
          {account ? <div className="mt-3"><MailPasswordForm account={account} /></div>
            : <p className="mt-2">The server has no email account set. Ask your web host administrator to set SMTP_HOST and SMTP_USER.</p>}
        </section>
      )}

      <section aria-labelledby="step-send" className="mt-6 border-t border-line pt-6">
        <h2 id="step-send" className="font-sans text-lg font-semibold">{ready ? "Step 1" : "Step 2"}: get a code</h2>
        <div className="mt-3">
          <ActionForm action={sendEmailCodeAction} submit="Email me a code" idPrefix="s-">
            <input type="hidden" name="purpose" value="setup" />
          </ActionForm>
        </div>
      </section>

      <section aria-labelledby="step-confirm" className="mt-6 border-t border-line pt-6">
        <h2 id="step-confirm" className="font-sans text-lg font-semibold">{ready ? "Step 2" : "Step 3"}: enter the code</h2>
        <div className="mt-3">
          <ActionForm action={mfaConfirmEmailSetupAction} submit="Turn on two-step sign-in" idPrefix="c-">
            <Input f={{ name: "code", label: "6-digit code from the email", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
          </ActionForm>
        </div>
      </section>
    </AuthShell>
  );
}
