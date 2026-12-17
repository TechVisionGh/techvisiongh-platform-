import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getSession, isStaff } from "@/lib/auth";
import { totpUri } from "@/lib/totp";
import { mfaBeginSetup, mfaConfirmSetupAction } from "../../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Set up two-step sign-in" };

export default async function MfaSetupPage() {
  const s = await getSession();
  if (!s || !isStaff(s.user.role)) redirect("/admin/login");
  if (s.user.mfaEnabled) redirect("/admin/mfa");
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
    </AuthShell>
  );
}
