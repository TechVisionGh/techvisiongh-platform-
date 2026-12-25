import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/content";
import { formatGhs } from "@/lib/academy/money";
import { ActionForm, Input } from "@/components/admin/ui";
import { grantAccessAction } from "../../../academy-actions";

export const metadata = { title: "Students and payments" };

export default async function Learners({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireStaff();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [learners, payments, courses] = await Promise.all([
    db.user.findMany({ where: { role: "LEARNER", ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}) }, include: { enrollments: { include: { course: { select: { title: true } } } }, _count: { select: { certificates: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
    db.coursePayment.findMany({ include: { user: { select: { name: true } }, course: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.course.findMany({ orderBy: [{ programmeOrder: "asc" }, { title: "asc" }], select: { id: true, title: true } }),
  ]);
  return (
    <div className="max-w-6xl">
      <p><Link href="/admin/academy" className="underline">Academy</Link></p>
      <h1 className="mt-4 text-4xl">Students and payments</h1>
      <form method="get" className="mt-6 flex max-w-lg items-end gap-3"><div className="field flex-1"><label htmlFor="lq">Search students</label><input id="lq" name="q" defaultValue={q} className="input" /></div><button className="btn btn-primary" type="submit">Search</button></form>
      <table className="table mt-6">
        <caption className="sr-only">Students, newest first</caption>
        <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Confirmed</th><th scope="col">Courses</th><th scope="col">Certificates</th><th scope="col">Joined</th></tr></thead>
        <tbody>
          {learners.length === 0 && <tr><td colSpan={6}>No students yet.</td></tr>}
          {learners.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.emailVerifiedAt ? "Yes" : "No"}</td><td>{u.enrollments.map((e) => `${e.course.title} (${e.source.toLowerCase()})`).join("; ") || "None"}</td><td>{u._count.certificates}</td><td>{formatDate(u.createdAt)}</td></tr>)}
        </tbody>
      </table>
      <section aria-labelledby="pays" className="mt-12">
        <h2 id="pays" className="text-2xl">Recent payments</h2>
        <table className="table mt-4">
          <caption className="sr-only">Course payments, newest first</caption>
          <thead><tr><th scope="col">Student</th><th scope="col">Course</th><th scope="col">Amount</th><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Reference</th><th scope="col">Date</th></tr></thead>
          <tbody>
            {payments.length === 0 && <tr><td colSpan={7}>No payments yet.</td></tr>}
            {payments.map((p) => <tr key={p.id}><td>{p.user.name}</td><td>{p.course.title}</td><td>{formatGhs(p.amountPesewas)}</td><td>{p.provider}</td><td>{p.status.toLowerCase()}</td><td className="font-mono">{p.reference}</td><td>{formatDate(p.createdAt)}</td></tr>)}
          </tbody>
        </table>
      </section>
      {me.user.role === "ADMIN" && (
        <section aria-labelledby="grant" className="mt-12 max-w-xl">
          <h2 id="grant" className="text-2xl">Give a student access</h2>
          <p className="mt-2 text-muted">For payments made another way, scholarships or staff testing. The student is emailed.</p>
          <div className="mt-4">
            <ActionForm action={grantAccessAction} submit="Give access" labels={{ email: "Email" }}>
              <Input f={{ name: "email", label: "Student's email address", type: "email" }} />
              <div className="field"><label htmlFor="f-courseId">Course</label><select id="f-courseId" name="courseId" className="input">{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}
