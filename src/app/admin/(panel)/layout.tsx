import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { RESOURCES } from "@/lib/admin/resources";
import { logoutAction } from "../actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff();
  const [newEnquiries, openSubs, pendingReleases, openTickets, pausedSites, aidWaiting, reviewsWaiting, aiWaiting] = await Promise.all([
    db.enquiry.count({ where: { status: "NEW" } }),
    db.submission.count({ where: { handled: false } }),
    db.release.count({ where: { approved: false, withdrawn: false } }),
    db.ticket.count({ where: { status: { not: "resolved" } } }),
    import("@/lib/paylock/overview").then((m) => m.paylockOverview()).then((o) => o.paused.length).catch(() => 0),
    db.aidApplication.count({ where: { status: "PENDING" } }),
    db.examAttempt.count({ where: { status: "REVIEW" } }),
    Promise.all([db.courseLesson.count({ where: { aiDraft: true } }), db.course.count({ where: { examDraft: true } }), db.courseLesson.count({ where: { aiBody: { not: "" } } })]).then(([a, b, c]) => a + b + c),
  ]);
  const admin = s.user.role === "ADMIN";
  const groups: { title: string; links: { href: string; label: string; count?: number; adminOnly?: boolean }[] }[] = [
    { title: "Overview", links: [{ href: "/admin", label: "Dashboard" }, { href: "/admin/analytics", label: "Analytics" }] },
    { title: "Requests", links: [
      { href: "/admin/enquiries", label: "Project enquiries", count: newEnquiries },
      { href: "/admin/tickets", label: "Client support requests", count: openTickets },
      { href: "/admin/submissions", label: "Messages and reports", count: openSubs },
      { href: "/admin/subscribers", label: "Newsletter subscribers" },
    ] },
    { title: "PayLock", links: [
      { href: "/admin/paylock", label: "Instalment plans and companies", count: pausedSites },
      { href: "/admin/enquiries", label: "Project requests (create plans here)" },
      { href: "/paylock-guide", label: "PayLock guide" },
    ] },
    { title: "Academy", links: [
      { href: "/admin/academy", label: "Courses" },
      { href: "/admin/academy/import", label: "Import courses" },
      { href: "/admin/academy/review", label: "Review AI-written content", count: aiWaiting },
      { href: "/admin/academy/aid", label: "Financial aid", count: aidWaiting },
      { href: "/admin/academy/reviews", label: "Examination reviews", count: reviewsWaiting },
      { href: "/admin/academy/learners", label: "Students and payments" },
    ] },
    { title: "Content", links: [
      ...RESOURCES.map((r) => ({ href: `/admin/r/${r.key}`, label: r.label, count: r.key === "releases" ? pendingReleases : undefined })),
      { href: "/admin/media", label: "Media library" },
    ] },
    { title: "Site", links: [
      { href: "/admin/seo", label: "SEO health" },
      { href: "/admin/integrations", label: "Integrations" },
      { href: "/admin/keys", label: "Keys and connections", adminOnly: true },
      { href: "/admin/settings", label: "Settings, pages and policies", adminOnly: true },
      { href: "/admin/users", label: "Users and permissions", adminOnly: true },
      { href: "/admin/audit", label: "Audit log", adminOnly: true },
      { href: "/admin/backup", label: "Backups", adminOnly: true },
      { href: "/admin/account", label: "My account" },
    ] },
  ];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[17rem_1fr]">
      <header className="border-b border-line bg-surface md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 p-5">
          <img src="/brand/mark.svg" alt="" width={32} height={32} />
          <div>
            <p className="font-display text-lg leading-tight">Tech Vision GH</p>
            <p className="text-sm text-muted">{s.user.name} · {s.user.role.toLowerCase()}</p>
          </div>
        </div>
        <nav aria-label="Dashboard" className="px-3 pb-6">
          {groups.map((g) => (
            <div key={g.title} className="mt-4">
              <h2 className="px-2 font-mono text-xs uppercase tracking-wider text-muted">{g.title}</h2>
              <ul className="mt-1">
                {g.links.filter((l) => admin || !l.adminOnly).map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="flex min-h-10 items-center justify-between px-2 py-1.5 no-underline hover:bg-raised">
                      <span>{l.label}</span>
                      {!!l.count && <span className="bg-accent px-2 text-sm font-semibold text-accent-ink">{l.count}<span className="sr-only">{l.href === "/admin/paylock" ? " paused" : " waiting"}</span></span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-6 flex flex-wrap gap-3 px-2">
            <Link href="/" className="underline">View website</Link>
            <form action={logoutAction}><button className="underline">Sign out</button></form>
          </div>
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="min-w-0 p-6 outline-none md:p-10">{children}</main>
    </div>
  );
}
