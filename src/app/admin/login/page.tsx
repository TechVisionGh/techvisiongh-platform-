import { loginAction } from "../actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  return (
    <AuthShell title="Sign in">
      {denied && <p className="mb-4 border-2 border-warn p-3 text-warn">Your account does not have access to that area.</p>}
      <ActionForm action={loginAction} submit="Continue" labels={{ email: "Email", password: "Password" }}>
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "username", required: true }} />
        <Input f={{ name: "password", label: "Password", type: "password", autoComplete: "current-password", required: true }} />
      </ActionForm>
      <p className="mt-6 text-sm text-muted">After your password you will be asked for a code from your authenticator app.</p>
    </AuthShell>
  );
}
