import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { courseOutline, enrollmentFor, progressFor, requireStudent } from "@/lib/academy/core";
import { finalExamRules, openAttempt } from "@/lib/academy/assessment";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { startExamAction } from "../../../actions";

export const metadata = pageMetadata({ title: "Final examination", description: "Final examination rules.", path: "/academy", noindex: true });

export default async function ExamStart({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ rules?: string }> }) {
  const { slug } = await params;
  const { rules: missed } = await searchParams;
  const u = await requireStudent(`/academy/examinations/start/${slug}`);
  const o = await courseOutline(slug);
  if (!o) notFound();
  if (u.staff || !(await enrollmentFor(u.user.id, o.id))) redirect(`/academy/courses/${slug}`);
  const open = await openAttempt(u.user.id, o.id, "FINAL", null);
  if (open) redirect(`/academy/examinations/${open.id}`);
  const p = await progressFor(u.user.id, o);
  const r = await finalExamRules(u.user.id, o);
  const ready = p.examOn && p.examEligible && !r.passed && r.left > 0 && !r.waitUntil;
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell max-w-3xl py-14">
        <h1 className="text-4xl">Final examination: {o.title}</h1>
        <h2 className="mt-8 text-2xl">Before you start</h2>
        <ul className="mt-3 list-disc pl-6 text-lg">
          <li>{Math.min(o.examQuestions, o._count.questions)} questions, chosen and ordered at random for you.</li>
          <li>You have {o.examMinutes} minutes. The timer runs on our server, so it keeps going if you close the page. Your answers are saved as you go and are marked when time runs out.</li>
          <li>The pass mark is {o.examPassMark}%. You have {r.left} of {o.examAttempts} {o.examAttempts === 1 ? "attempt" : "attempts"} left{o.examRetakeHours ? `, with ${o.examRetakeHours} hours between attempts` : ""}.</li>
          <li>Your screen reader, magnifier, braille display and keyboard commands all work as usual. Using them is never counted against you.</li>
          {o.examSecurity >= 2 && <li>Exam Guard is on. It notes if you leave the examination page for a while, open it in a second window, or paste text. You will be warned each time. After {3} notes your result is checked by a person before a certificate is issued. Nothing ends your examination automatically.</li>}
          <li>Do the examination on your own, without help from other people or other websites.</li>
        </ul>
        {!ready ? (
          <p className="mt-8 border-2 border-warn p-4 text-lg">
            {r.passed ? "You have already passed this examination."
              : !p.examEligible ? "Finish every lesson and pass the module quizzes first."
              : r.left <= 0 ? "You have used all your attempts. Contact us if you need help."
              : r.waitUntil ? `You can try again after ${r.waitUntil.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}.`
              : "The examination is not available yet."}
            {" "}<Link href={`/academy/learn/${o.slug}`} className="underline">Back to the course</Link>
          </p>
        ) : (
          <form action={startExamAction} className="mt-8 grid gap-5">
            <input type="hidden" name="course" value={o.slug} />
            {missed && <p role="alert" className="border-2 border-danger p-3 font-semibold text-danger">Please confirm that you have read the rules.</p>}
            <label className="flex items-start gap-3 text-lg"><input type="checkbox" name="rules" className="mt-1 h-5 w-5" required /> I have read the rules and I am ready to start. The timer starts now.</label>
            <div><button className="btn btn-primary" type="submit">Start the examination</button></div>
          </form>
        )}
      </div>
    </>
  );
}
