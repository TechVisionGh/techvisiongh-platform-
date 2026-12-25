import Link from "next/link";
import { academyUser, ACADEMY } from "@/lib/academy/core";
import { academySignOut } from "@/app/(site)/academy/actions";

/** The Academy's own small menu, under the site header. */
export async function AcademyNav({ current }: { current?: "courses" | "dashboard" | "verify" | "account" }) {
  const u = await academyUser();
  const link = (href: string, label: string, key: string) => (
    <li><Link href={href} aria-current={current === key ? "page" : undefined} className={`flex min-h-11 items-center px-1 no-underline hover:underline ${current === key ? "font-semibold underline decoration-2 underline-offset-8" : ""}`}>{label}</Link></li>
  );
  return (
    <nav aria-label={ACADEMY} className="border-b border-line bg-raised">
      <div className="shell flex flex-wrap items-center gap-x-6 gap-y-1 py-1">
        <span className="font-mono text-xs uppercase tracking-widest text-muted">{ACADEMY}</span>
        <ul className="flex flex-wrap items-center gap-x-5">
          {link("/academy", "Courses", "courses")}
          {u && link("/academy/dashboard", "My Academy", "dashboard")}
          {link("/academy/verify", "Verify a certificate", "verify")}
        </ul>
        <div className="ml-auto flex items-center gap-4">
          {u ? (
            <form action={academySignOut}><span className="mr-3 text-sm text-muted">Signed in as {u.user.name}{u.staff ? " (staff preview)" : ""}</span><button className="min-h-11 underline" type="submit">Sign out</button></form>
          ) : (
            <><Link href="/academy/sign-in" className="min-h-11 py-2 underline">Sign in</Link><Link href="/academy/join" className="btn btn-primary min-h-11 px-4 py-1.5">Create an account</Link></>
          )}
        </div>
      </div>
    </nav>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span>{percent}%</span></div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-1 h-2 border border-line bg-paper">
        <div className="h-full bg-[var(--accent)]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
