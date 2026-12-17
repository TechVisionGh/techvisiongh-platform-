import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { logoutAction, mfaVerifyAction } from "../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Two-step sign-in" };

export default async function MfaPage() {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.user.mfaEnabled) redirect("/admin/mfa/setup");
  if (s.mfaPassed) redirect("/admin");
  return (
    <AuthShell title="Enter your sign-in code">
      <ActionForm action={mfaVerifyAction} submit="Verify">
        <Input f={{ name: "code", label: "6-digit code from your authenticator app", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
      </ActionForm>
      <form action={logoutAction} className="mt-6"><button className="btn-quiet">Cancel and sign out</button></form>
    </AuthShell>
  );
}
