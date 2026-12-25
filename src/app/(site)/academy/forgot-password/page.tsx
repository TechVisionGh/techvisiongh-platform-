import { pageMetadata } from "@/lib/seo";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { forgotAction } from "../actions";

export const metadata = pageMetadata({ title: "Reset your password", description: "Reset your Academy password.", path: "/academy/forgot-password", noindex: true });

export default function Forgot() {
  return (
    <AccountShell title="Reset your password" intro="Enter the email address of your Academy account. If it has an account, we will email a 6-digit code.">
      <ActionForm action={forgotAction} submit="Email me a code" labels={{ email: "Email" }}>
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "email", required: true }} />
      </ActionForm>
    </AccountShell>
  );
}
