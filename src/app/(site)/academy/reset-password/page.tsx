import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { resetAction } from "../actions";

export const metadata = pageMetadata({ title: "Choose a new password", description: "Choose a new Academy password.", path: "/academy/reset-password", noindex: true });

export default async function Reset({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email = "" } = await searchParams;
  return (
    <AccountShell title="Choose a new password" intro="If that address has an account, a code is on its way. It expires in 15 minutes.">
      <ActionForm action={resetAction} submit="Save my new password" labels={{ code: "Code", password: "New password" }}>
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "username", defaultValue: email, required: true }} />
        <Input f={{ name: "code", label: "6-digit code", autoComplete: "one-time-code", inputMode: "numeric", required: true }} />
        <Input f={{ name: "password", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 12 characters.", required: true }} />
      </ActionForm>
      <p className="mt-6"><Link href="/academy/forgot-password" className="underline">Send a new code</Link></p>
    </AccountShell>
  );
}
