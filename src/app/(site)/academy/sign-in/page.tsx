import Link from "next/link";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { academyUser } from "@/lib/academy/core";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { signInAction } from "../actions";

export const metadata = pageMetadata({ title: "Sign in to the Academy", description: "Sign in to Tech Vision GH Academy.", path: "/academy/sign-in", noindex: true });

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/academy/dashboard" } = await searchParams;
  if (await academyUser()) redirect(next.startsWith("/academy") ? next : "/academy/dashboard");
  return (
    <AccountShell title="Sign in">
      <ActionForm action={signInAction} submit="Sign in" labels={{ email: "Email", password: "Password" }}>
        <input type="hidden" name="next" value={next} />
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "username", required: true }} />
        <Input f={{ name: "password", label: "Password", type: "password", autoComplete: "current-password", required: true }} />
      </ActionForm>
      <p className="mt-6"><Link href="/academy/forgot-password" className="underline">Forgot your password?</Link></p>
      <p className="mt-2">New here? <Link href={`/academy/join?next=${encodeURIComponent(next)}`} className="underline">Create an account</Link></p>
    </AccountShell>
  );
}
