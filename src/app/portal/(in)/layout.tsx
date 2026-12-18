import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { logoutAction } from "@/app/admin/actions";
import { db } from "@/lib/db";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const s = await requireClient();
  const company = await db.paylockAgency.findFirst({ where: { ownerUserId: s.userId }, select: { id: true } });
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="shell flex min-h-16 flex-wrap items-center justify-between gap-4">
          <Link href="/portal" className="flex items-center gap-3 no-underline">
            <img src="/brand/mark.svg" alt="" width={28} height={28} />
            <span className="font-display text-lg">Client portal</span>
          </Link>
          <div className="flex items-center gap-4">
            {company && <Link href="/portal/paylock" className="underline">PayLock</Link>}
            <span className="text-muted">{s.user.name}</span>
            <Link href="/" className="underline">Website</Link>
            <form action={logoutAction}><button className="underline">Sign out</button></form>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="shell py-10 outline-none">{children}</main>
    </>
  );
}
