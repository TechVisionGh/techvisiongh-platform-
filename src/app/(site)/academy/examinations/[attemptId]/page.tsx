import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { requireStudent } from "@/lib/academy/core";
import { grade, quizReview, shownQuestions } from "@/lib/academy/assessment";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { ExamGuard } from "@/components/academy/ExamGuard";
import { submitAttemptAction } from "../../actions";

export const metadata = pageMetadata({ title: "Examination", description: "Quiz or examination.", path: "/academy", noindex: true });
export const dynamic = "force-dynamic";

export default async function AttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const u = await requireStudent("/academy/examinations");
  let a = await db.examAttempt.findFirst({ where: { id: attemptId, userId: u.user.id }, include: { course: true, module: true } });
  if (!a) notFound();
  if (a.status === "OPEN" && a.deadline && Date.now() > a.deadline.getTime() + 20_000) a = (await grade(a.id, "EXPIRED"))!;
  const name = a.kind === "FINAL" ? `Final examination: ${a.course.title}` : `Quiz: ${a.module?.title ?? a.course.title}`;
  const back = `/academy/learn/${a.course.slug}`;

  if (a.status !== "OPEN") {
    const mark = a.kind === "FINAL" ? a.course.examPassMark : a.module?.quizPassMark ?? 70;
    const review = a.kind === "QUIZ" ? await quizReview(a) : [];
    const cert = a.passed && a.status !== "REVIEW" ? await db.certificate.findUnique({ where: { userId_courseId: { userId: u.user.id, courseId: a.courseId } } }) : null;
    return (
      <>
        <AcademyNav current="dashboard" />
        <div className="shell max-w-3xl py-14">
          <h1 className="text-4xl">{name}: result</h1>
          <div role="status" className={`mt-8 border-2 p-5 ${a.status === "REVIEW" ? "border-warn" : a.passed ? "border-ok" : "border-danger"}`}>
            {a.status === "VOID" ? <p className="text-xl">This attempt was cancelled by our team{a.reviewNote ? `: ${a.reviewNote}` : "."}</p> : (
              <>
                <p className="text-2xl font-semibold">{a.percent}%{a.status === "REVIEW" ? ", being reviewed" : a.passed ? ", passed" : ", not passed yet"}</p>
                <p className="mt-2 text-lg">You scored {a.score} out of {a.total}. The pass mark is {mark}%.{a.status === "EXPIRED" ? " Time ran out, so the answers saved by then were marked." : ""}</p>
                {a.status === "REVIEW" && <p className="mt-2">Exam Guard noted {a.incidentCount} events during this attempt, so a person will check it before a certificate is issued. This is not a finding of misconduct. We will email you.</p>}
                {a.reviewNote && a.status !== "REVIEW" && <p className="mt-2">Note from our team: {a.reviewNote}</p>}
              </>
            )}
          </div>
          {cert && <p className="mt-6"><Link href={`/academy/certificates/${cert.code}`} className="btn btn-primary">View your certificate</Link></p>}
          {review.length > 0 && (
            <section aria-labelledby="rev" className="mt-10">
              <h2 id="rev" className="text-2xl">Your answers</h2>
              <ol className="mt-4 grid gap-4">
                {review.map((r) => (
                  <li key={r.number} className="card p-4">
                    <p className="font-semibold">Question {r.number}: {r.right ? "correct" : "not correct"}</p>
                    <p className="mt-1">{r.prompt}</p>
                    <p className="mt-1 text-muted">Your answer: {r.yours.length ? r.yours.join(", ") : "no answer"}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-muted">Go back to the lessons for any question you missed, then try the quiz again.</p>
            </section>
          )}
          <p className="mt-8"><Link href={back} className="underline">Back to the course</Link></p>
        </div>
      </>
    );
  }

  const qs = await shownQuestions(a);
  const order = (a.optionOrder ?? {}) as Record<string, number[]>;
  const saved = (a.answers ?? {}) as Record<string, number[]>;
  const chosen = (qid: string, shownIndex: number) => (saved[qid] ?? []).includes(order[qid]?.[shownIndex] ?? -1);
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell max-w-3xl py-10">
        <h1 className="text-4xl">{name}</h1>
        <p className="mt-3 text-lg text-muted">{qs.length} questions. Choose your answers, then submit at the end. {a.kind === "QUIZ" ? "There is no time limit." : ""}</p>
        <ExamGuard attemptId={a.id} formId="exam-form" deadline={a.deadline?.toISOString() ?? null} guard={a.security >= 2} />
        <form id="exam-form" action={submitAttemptAction} className="mt-6 grid gap-8">
          <input type="hidden" name="attempt" value={a.id} />
          {qs.map((q) => (
            <fieldset key={q.id} className="card p-5">
              <legend className="px-1 text-lg font-semibold">Question {q.number} of {qs.length}{q.marks > 1 ? ` (${q.marks} marks)` : ""}: {q.prompt}</legend>
              {q.type === "multiple" && <p className="mt-1 text-muted">Choose all that apply.</p>}
              <div className="mt-3 grid gap-2">
                {q.options.map((opt, i) => (
                  <label key={i} className="flex min-h-11 items-start gap-3 py-1">
                    <input type={q.type === "multiple" ? "checkbox" : "radio"} name={`q_${q.id}`} value={i} defaultChecked={chosen(q.id, i)} className="mt-1 h-5 w-5 shrink-0" />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="border-t border-line pt-6">
            <p className="mb-4">When you submit, your answers are marked and cannot be changed.</p>
            <button className="btn btn-primary" type="submit">Submit my answers</button>
          </div>
        </form>
      </div>
    </>
  );
}
