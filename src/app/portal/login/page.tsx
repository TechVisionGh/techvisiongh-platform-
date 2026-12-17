import { loginAction } from "@/app/admin/actions";
import { ActionForm, Input } from "@/components/admin/ui";
import { AuthShell } from "@/components/admin/AuthShell";

export const metadata = { title: "Sign in" };

export default function PortalLogin() {
  return (
    <AuthShell title="Client portal sign in" area="Client portal">
      <ActionForm action={loginAction} submit="Sign in" labels={{ email: "Email", password: "Password" }}>
        <input type="hidden" name="portal" value="1" />
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "username", required: true }} />
        <Input f={{ name: "password", label: "Password", type: "password", autoComplete: "current-password", required: true }} />
      </ActionForm>
      <p className="mt-6 text-sm text-muted">Portal accounts are created by Tech Vision GH when a project starts. To discuss a new project, use the project request form on our website.</p>
    </AuthShell>
  );
}
