import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { requireStudent } from "@/lib/academy/core";
import { confirmCoursePayment } from "@/lib/academy/payments";
import { formatGhs } from "@/lib/academy/money";
import { testModeOn } from "@/lib/paylock/providers";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { testPaymentAction } from "../actions";

export const metadata = pageMetadata({ title: "Payment status", description: "Course payment status.", path: "/academy/payment", noindex: true });
export const dynamic = "force-dynamic";

export default async function PaymentStatus({ searchParams }: { searchParams: Promise<{ ref?: string; reference?: string; trxref?: string; prompt?: string }> }) {
  const sp = await searchParams;
  const ref = String(sp.ref ?? sp.reference ?? sp.trxref ?? "").slice(0, 40);
  const u = await requireStudent(`/academy/payment?ref=${encodeURIComponent(ref)}`);
  const mine = await db.coursePayment.findFirst({ where: { reference: ref, userId: u.user.id } });
  if (!mine) notFound();
  // The gateway is asked directly; what the browser was told is never trusted.
  const p = (await confirmCoursePayment(ref)) ?? mine;
  const course = await db.course.findUniqueOrThrow({ where: { id: p.courseId }, select: { slug: true, title: true } });
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell max-w-2xl py-14">
        <h1 className="text-4xl">Payment for {course.title}</h1>
        <div role="status" className={`mt-8 border-2 p-5 ${p.status === "PAID" ? "border-ok" : p.status === "FAILED" ? "border-danger" : "border-warn"}`}>
          {p.status === "PAID" ? (
            <><p className="text-xl font-semibold">Payment received. You are enrolled.</p><p className="mt-2">We also sent a receipt to your email.</p></>
          ) : p.status === "FAILED" ? (
            <p className="text-xl font-semibold">The payment was not completed. You have not been charged for this attempt.</p>
          ) : (
            <><p className="text-xl font-semibold">Waiting for confirmation.</p><p className="mt-2">{sp.prompt ? "Approve the prompt on your phone, then choose Check again." : "We have not had confirmation from the payment provider yet. This can take a minute."}</p></>
          )}
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3">
          <dt className="text-muted">Amount</dt><dd>{formatGhs(p.amountPesewas)}</dd>
          <dt className="text-muted">Reference</dt><dd className="font-mono">{p.reference}</dd>
        </dl>
        <p className="mt-8 flex flex-wrap gap-4">
          {p.status === "PAID" ? <Link href={`/academy/learn/${course.slug}`} className="btn btn-primary">Start learning</Link>
            : p.status === "FAILED" ? <Link href={`/academy/courses/${course.slug}`} className="btn btn-primary">Try again</Link>
            : <Link href={`/academy/payment?ref=${encodeURIComponent(p.reference)}`} className="btn btn-primary">Check again</Link>}
          <Link href="/academy/dashboard" className="underline">My Academy</Link>
        </p>
        {p.status === "PENDING" && p.provider === "test" && testModeOn() && (
          <form action={testPaymentAction} className="mt-10 border-2 border-dashed border-warn p-4">
            <p className="font-semibold">Test mode (not on the live site): choose what the payment provider would answer.</p>
            <input type="hidden" name="ref" value={p.reference} />
            <div className="mt-3 flex gap-3">
              <button className="btn btn-primary" name="outcome" value="success" type="submit">Test: payment succeeded</button>
              <button className="btn btn-ghost" name="outcome" value="failed" type="submit">Test: payment failed</button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
