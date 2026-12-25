import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { requireStudent } from "@/lib/academy/core";
import { AcademyNav } from "@/components/academy/AcademyNav";

export const metadata = pageMetadata({ title: "My quizzes and examinations", description: "Your attempts.", path: "/academy/examinations", noindex: true });

export default async function Attempts() {
  const u = await requireStudent("/academy/examinations");
  const list = await db.examAttempt.findMany({ where: { userId: u.user.id }, include: { course: { select: { title: true } }, module: { select: { title: true } } }, orderBy: { startedAt: "desc" }, take: 100 });
  return (
    <>
      <AcademyNav current="dashboard" />
      <div className="shell py-14">
        <h1 className="text-4xl">My quizzes and examinations</h1>
        {list.length === 0 ? <p className="mt-6">No attempts yet.</p> : (
          <table className="mt-8 w-full max-w-4xl text-left">
            <caption className="sr-only">Your attempts, newest first</caption>
            <thead><tr className="border-b border-line"><th scope="col" className="py-2">What</th><th scope="col">Started</th><th scope="col">Result</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="border-b border-line">
                  <td className="py-2"><Link href={`/academy/examinations/${a.id}`} className="underline">{a.kind === "FINAL" ? `Final examination: ${a.course.title}` : `Quiz: ${a.module?.title ?? a.course.title}`}</Link></td>
                  <td>{a.startedAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td>{a.status === "OPEN" ? "In progress" : a.status === "REVIEW" ? `${a.percent}%, being reviewed` : a.status === "VOID" ? "Cancelled" : `${a.percent}%, ${a.passed ? "passed" : "not passed"}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
