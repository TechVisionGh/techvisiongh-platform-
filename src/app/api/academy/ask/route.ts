import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { academyUser, courseOutline, enrollmentFor, lessonOpen } from "@/lib/academy/core";
import { askAssistant, assistantOn, dailyLimit, usedToday, type Turn } from "@/lib/academy/assistant";
import { rateLimit } from "@/lib/security";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!assistantOn()) return json({ error: "The assistant is not switched on yet." }, 503);
  const u = await academyUser();
  if (!u) return json({ error: "Sign in to ask questions." }, 401);
  if (!u.staff && !u.user.emailVerifiedAt) return json({ error: "Confirm your email address first." }, 403);
  let body: { lessonId?: unknown; question?: unknown; history?: unknown } = {};
  try { body = await req.json(); } catch { /* empty */ }
  const question = String(body.question ?? "").trim().slice(0, 1500);
  if (question.length < 2) return json({ error: "Type your question first." }, 400);
  const lesson = await db.courseLesson.findUnique({ where: { id: String(body.lessonId ?? "") }, include: { module: { include: { course: { select: { slug: true, title: true, id: true } } } } } });
  if (!lesson) return json({ error: "Lesson not found." }, 404);
  const o = await courseOutline(lesson.module.course.slug, u.staff);
  if (!o) return json({ error: "Lesson not found." }, 404);
  const enrolled = u.staff ? null : await enrollmentFor(u.user.id, o.id);
  // Only enrolled students (and staff) can use it, and only on lessons they can open.
  if (!u.staff && !enrolled) return json({ error: "Join the course to ask questions about its lessons." }, 403);
  const done = new Set((await db.lessonProgress.findMany({ where: { userId: u.user.id }, select: { lessonId: true } })).map((d) => d.lessonId));
  if (!lessonOpen(o, lesson.id, !!enrolled, done, u.staff).open) return json({ error: "This lesson is not open to you yet." }, 403);
  const exam = await db.examAttempt.findFirst({ where: { userId: u.user.id, kind: "FINAL", status: "OPEN", deadline: { gt: new Date() } }, select: { id: true } });
  if (exam) return json({ error: "The assistant is closed while you have a final examination open. Finish or submit it first." }, 403);
  if (!(await rateLimit("academy-ask", 20, 600))) return json({ error: "Too many questions in a few minutes. Wait a little, then try again." }, 429);
  const limit = dailyLimit();
  if (!u.staff && (await usedToday(u.user.id)) >= limit) return json({ error: `You have asked ${limit} questions today, the daily limit. You can ask more tomorrow.` }, 429);
  const history: Turn[] = Array.isArray(body.history)
    ? (body.history as unknown[]).flatMap((t) => {
        const r = t as { role?: unknown; text?: unknown };
        return (r.role === "user" || r.role === "assistant") && typeof r.text === "string" ? [{ role: r.role, text: r.text }] : [];
      })
    : [];
  const r = await askAssistant({ userId: u.user.id, lessonId: lesson.id, courseTitle: o.title, moduleTitle: lesson.module.title, lessonTitle: lesson.title, lesson: lesson.body, history, question });
  if (!r.ok) return json({ error: r.error }, 502);
  return json({ answer: r.answer, left: u.staff ? null : Math.max(0, limit - (await usedToday(u.user.id))) });
}
