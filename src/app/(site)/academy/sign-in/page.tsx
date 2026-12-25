import Link from "next/link";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { academyUser } from "@/lib/academy/core";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { GoogleButton } from "@/components/academy/GoogleButton";
import { signInAction } from "../actions";

export const metadata = pageMetadata({ title: "Sign in to the Academy", description: "Sign in to Tech Vision GH Academy.", path: "/academy/sign-in", noindex: true });

const GOOGLE_MSG: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  expired: "That Google sign-in took too long or was opened twice. Please try again.",
  failed: "Google could not confirm your account. Please try again, or use your email address.",
  staff: "That email address belongs to a Tech Vision GH staff or client account, which cannot be used for the Academy with Google.",
  busy: "Too many sign-in attempts. Wait 15 minutes and try again.",
  off: "Google sign-in is not switched on yet. Use your email address.",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; google?: string }> }) {
  const { next = "/academy/dashboard", google } = await searchParams;
  if (await academyUser()) redirect(next.startsWith("/academy") ? next : "/academy/dashboard");
  return (
    <AccountShell title="Sign in">
      {google && GOOGLE_MSG[google] && <p role="alert" className="mb-6 border-2 border-danger p-3 font-semibold">{GOOGLE_MSG[google]}</p>}
      <GoogleButton next={next} label="Sign in with Google" />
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
