import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { courseOutline, progressFor, requireStudent } from "@/lib/academy/core";
import { formatGhs } from "@/lib/academy/money";
import { AcademyNav, ProgressBar } from "@/components/academy/AcademyNav";

export const metadata = pageMetadata({ title: "My Academy", description: "Your courses, progress and certificates.", path: "/academy/dashboard", noindex: true });

const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  const u = await requireStudent("/academy/dashboard");
  const [enrolments, certs, aid, payments] = await Promise.all([
    db.enrollment.findMany({ where: { userId: u.user.id }, include: { course: { select: { slug: true, title: true } } }, orderBy: { createdAt: "desc" } }),
    db.certificate.findMany({ where: { userId: u.user.id }, orderBy: { issuedAt: "desc" } }),
    db.aidApplication.findMany({ where: { userId: u.user.id }, include: { course: { select: { title: true, slug: true } } }, orderBy: { createdAt: "desc" } }),
    db.coursePayment.findMany({ where: { userId: u.user.id }, include: { course: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const rows = await Promise.all(enrolments.map(async (e) => {
    const o = await courseOutline(e.course.slug, true, false);
    return o ? { e, o, p: await progressFor(u.user.id, o) } : null;
  }));
  const courses = rows.filter((r) => r !== null);
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell py-14">
        <h1 className="text-4xl">My Academy</h1>
        <p className="mt-3 text-lg text-muted">Welcome, {u.user.name}.</p>
        {reset && <p role="status" className="mt-6 border-2 border-ok p-3 font-semibold">Your password was changed and other devices were signed out.</p>}
        {u.staff && <p className="mt-6 border-2 border-warn p-3">You are signed in as staff. Staff can preview every course but do not enrol. Manage courses in the dashboard under Academy.</p>}

        <section aria-labelledby="my-courses" className="mt-10">
          <h2 id="my-courses" className="text-3xl">My courses</h2>
          {courses.length === 0 ? (
            <p className="mt-4">You have not joined a course yet. <Link href="/academy" className="underline">Browse courses</Link></p>
          ) : (
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {courses.map(({ e, o, p }) => (
                <li key={e.id} className="card p-5">
                  <h3 className="text-xl"><Link href={`/academy/learn/${o.slug}`}>{o.title}</Link></h3>
                  <div className="mt-4"><ProgressBar percent={p.percent} label={`${p.lessonsDone} of ${p.total} lessons done`} /></div>
                  <p className="mt-4">
                    {p.cert ? <Link href={`/academy/certificates/${p.cert.code}`} className="underline">View your certificate</Link>
                      : p.examHeld ? "Your examination is being reviewed."
                      : p.next ? <Link href={`/academy/learn/${o.slug}/${p.next.id}`} className="btn btn-primary">{p.lessonsDone ? "Continue" : "Start"}: {p.next.title}</Link>
                      : p.examOn && p.examEligible ? <Link href={`/academy/examinations/start/${o.slug}`} className="btn btn-primary">Take the final examination</Link>
                      : <Link href={`/academy/learn/${o.slug}`} className="underline">Open the course</Link>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="certs" className="mt-12">
          <h2 id="certs" className="text-3xl">Certificates</h2>
          {certs.length === 0 ? <p className="mt-4 text-muted">Certificates appear here when you finish a course.</p> : (
            <ul className="mt-4 grid gap-2">
              {certs.map((c) => <li key={c.id}><Link href={`/academy/certificates/${c.code}`} className="underline">{c.courseTitle}</Link>, issued {date(c.issuedAt)}, number {c.code}{c.status === "REVOKED" ? " (revoked)" : ""}</li>)}
            </ul>
          )}
        </section>

        {aid.length > 0 && (
          <section aria-labelledby="aid" className="mt-12">
            <h2 id="aid" className="text-3xl">Financial aid applications</h2>
            <ul className="mt-4 grid gap-2">
              {aid.map((a) => (
                <li key={a.id}>
                  <Link href={`/academy/courses/${a.course.slug}`} className="underline">{a.course.title}</Link>: {a.status === "PENDING" ? "waiting for a decision" : a.status === "APPROVED" ? `approved${a.approvedPesewas != null ? `, your price is ${formatGhs(a.approvedPesewas)}` : ""}` : "not approved"}{a.staffNote && a.status !== "PENDING" ? `. Note: ${a.staffNote}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        {payments.length > 0 && (
          <section aria-labelledby="pay" className="mt-12">
            <h2 id="pay" className="text-3xl">Payments</h2>
            <table className="mt-4 w-full max-w-3xl text-left">
              <caption className="sr-only">Your course payments</caption>
              <thead><tr className="border-b border-line"><th scope="col" className="py-2">Course</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Reference</th></tr></thead>
              <tbody>
                {payments.map((p) => <tr key={p.id} className="border-b border-line"><td className="py-2">{p.course.title}</td><td>{formatGhs(p.amountPesewas)}</td><td>{p.status === "PAID" ? "Paid" : p.status === "FAILED" ? "Not completed" : <Link href={`/academy/payment?ref=${p.reference}`} className="underline">Waiting, check status</Link>}</td><td className="font-mono text-sm">{p.reference}</td></tr>)}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </>
  );
}
