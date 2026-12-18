import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getSession, isStaff } from "@/lib/auth";
import { totpUri } from "@/lib/totp";
import { EMAIL_CODE_MINUTES, emailConfigured, maskEmail } from "@/lib/email-code";
import { mfaBeginSetup, mfaConfirmEmailSetupAction, mfaConfirmSetupAction, sendEmailCodeAction } from "../../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Set up two-step sign-in" };

export default async function MfaSetupPage({ searchParams }: { searchParams: Promise<{ method?: string }> }) {
  const s = await getSession();
  if (!s || !isStaff(s.user.role)) redirect("/admin/login");
  if (s.user.mfaEnabled) redirect("/admin/mfa");
  const { method } = await searchParams;
  const canEmail = emailConfigured();
  const useApp = method === "app" || !canEmail;

  if (!useApp) {
    return (
      <AuthShell title="Set up two-step sign-in">
        <p>Staff accounts need a second step at every sign-in. Each time you sign in, we will email a 6-digit code to <strong>{maskEmail(s.user.email)}</strong>. Codes expire after {EMAIL_CODE_MINUTES} minutes and work once.</p>
        <p className="mt-3 text-sm text-muted">Keep this email account protected with its own strong password and two-step verification, because anyone who can read it can receive your codes.</p>
        <div className="mt-6">
          <ActionForm action={sendEmailCodeAction} submit="Email me a code" idPrefix="s-">
            <input type="hidden" name="purpose" value="setup" />
          </ActionForm>
        </div>
        <div className="mt-6 border-t border-line pt-6">
          <ActionForm action={mfaConfirmEmailSetupAction} submit="Turn on two-step sign-in" idPrefix="c-">
            <Input f={{ name: "code", label: "6-digit code from the email", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
          </ActionForm>
        </div>
        <p className="mt-6 text-sm"><Link href="/admin/mfa/setup?method=app">Use an authenticator app instead</Link></p>
      </AuthShell>
    );
  }

  await mfaBeginSetup();
  const user = await db.user.findUniqueOrThrow({ where: { id: s.userId } });
  const uri = totpUri(user.totpSecret!, user.email);
  const svg = await QRCode.toString(uri, { type: "svg", margin: 1 });
  const grouped = user.totpSecret!.match(/.{1,4}/g)!.join(" ");

  return (
    <AuthShell title="Set up two-step sign-in">
      <p>Staff accounts need a second step at every sign-in. Use any authenticator app, such as Google Authenticator, Microsoft Authenticator or 2FAS.</p>
      <h2 className="mt-6 font-sans text-lg font-semibold">Option 1: type the key</h2>
      <p className="mt-1">In your app, choose to enter a setup key, then type:</p>
      <p className="mt-2 select-all break-all border border-line bg-raised p-3 font-mono text-lg tracking-wider">{grouped}</p>
      <p className="mt-1 text-sm text-muted">Account: {user.email}. Type: time-based.</p>
      <h2 className="mt-6 font-sans text-lg font-semibold">Option 2: scan the code</h2>
      <div className="mt-2 w-48 bg-white p-2" role="img" aria-label="QR code containing the same setup key" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="mt-8">
        <ActionForm action={mfaConfirmSetupAction} submit="Turn on two-step sign-in">
          <Input f={{ name: "code", label: "Enter the 6-digit code your app now shows", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
        </ActionForm>
      </div>
      {canEmail && <p className="mt-6 text-sm"><Link href="/admin/mfa/setup">Get codes by email instead</Link></p>}
    </AuthShell>
  );
}
