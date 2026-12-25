import Link from "next/link";
import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { academyUser } from "@/lib/academy/core";
import { ActionForm, Input } from "@/components/admin/ui";
import { AccountShell } from "@/components/academy/AccountShell";
import { GoogleButton } from "@/components/academy/GoogleButton";
import { joinAction } from "../actions";

export const metadata = pageMetadata({ title: "Create an Academy account", description: "Create a free Tech Vision GH Academy account.", path: "/academy/join", noindex: true });

export default async function Join({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/academy/dashboard" } = await searchParams;
  if (await academyUser()) redirect(next.startsWith("/academy") ? next : "/academy/dashboard");
  return (
    <AccountShell title="Create an account" intro="An account is free. You need one to save your progress, pay for courses and receive certificates.">
      <GoogleButton next={next} label="Continue with Google" />
      <ActionForm action={joinAction} submit="Create my account" labels={{ name: "Full name", email: "Email", password: "Password", consent: "Agreement" }}>
        <input type="hidden" name="next" value={next} />
        <Input f={{ name: "name", label: "Full name", hint: "As it should appear on your certificates.", autoComplete: "name", required: true }} />
        <Input f={{ name: "email", label: "Email address", type: "email", autoComplete: "email", hint: "We will send a code to confirm it.", required: true }} />
        <Input f={{ name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 12 characters. A short sentence is easy to remember.", required: true }} />
        <div className="field">
          <label className="flex items-start gap-3" htmlFor="f-consent">
            <input id="f-consent" type="checkbox" name="consent" className="mt-1 h-5 w-5 accent-[var(--accent)]" />
            <span>I agree to the <Link href="/terms" className="underline">terms</Link> and the <Link href="/privacy" className="underline">privacy notice</Link>.</span>
          </label>
        </div>
      </ActionForm>
      <p className="mt-6">Already have an account? <Link href={`/academy/sign-in?next=${encodeURIComponent(next)}`} className="underline">Sign in</Link></p>
    </AccountShell>
  );
}
