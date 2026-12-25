import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { issueCertificateIfDue } from "./core";

/** Exam Guard: incidents before an attempt is held for a person to review. Warnings come first. */
export const GUARD = { warnAt: 1, finalWarnAt: 2, reviewAt: 3 } as const;
export const INCIDENT_TYPES = ["hidden", "blur", "fullscreen-exit", "paste", "second-window", "reconnect"] as const;
/** Grace period after the deadline, for a submission already on its way. */
const GRACE_MS = 20_000;

export type QType = "single" | "multiple" | "truefalse";
export type ShownQuestion = { id: string; number: number; type: QType; prompt: string; options: string[]; marks: number };

function shuffle<T>(a: T[]) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

const asStrings = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const asInts = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter(Number.isInteger) : []);

/** Attempts that ran out of time are marked with whatever was saved. Called whenever an attempt is touched. */
async function closeIfExpired(a: { id: string; deadline: Date | null; status: string }) {
  if (a.status === "OPEN" && a.deadline && Date.now() > a.deadline.getTime() + GRACE_MS) {
    await grade(a.id, "EXPIRED");
    return true;
  }
  return false;
}

export async function openAttempt(userId: string, courseId: string, kind: "QUIZ" | "FINAL", moduleId: string | null) {
  const a = await db.examAttempt.findFirst({ where: { userId, courseId, kind, moduleId, status: "OPEN" }, orderBy: { startedAt: "desc" } });
  if (a && (await closeIfExpired(a))) return null;
  return a;
}

export async function finalExamRules(userId: string, course: { id: string; examAttempts: number; examRetakeHours: number }) {
  const past = await db.examAttempt.findMany({ where: { userId, courseId: course.id, kind: "FINAL", status: { not: "OPEN" } }, orderBy: { startedAt: "desc" } });
  const used = past.filter((p) => p.status !== "VOID").length;
  const last = past[0];
  const waitUntil = last && !last.passed ? new Date(last.submittedAt!.getTime() + course.examRetakeHours * 3600_000) : null;
  return { used, left: Math.max(0, course.examAttempts - used), waitUntil: waitUntil && waitUntil > new Date() ? waitUntil : null, passed: past.some((p) => p.passed) };
}

/** Starts (or returns the open) quiz or examination attempt. The server picks and orders the questions. */
export async function startAttempt(userId: string, course: { id: string; examQuestions: number; examMinutes: number; examSecurity: number }, kind: "QUIZ" | "FINAL", moduleId: string | null) {
  const open = await openAttempt(userId, course.id, kind, moduleId);
  if (open) return open;
  const pool = await db.question.findMany({
    where: kind === "QUIZ" ? { courseId: course.id, bank: "QUIZ", moduleId } : { courseId: course.id, bank: "FINAL" },
    select: { id: true, options: true },
  });
  if (!pool.length) return null;
  const picked = kind === "FINAL" ? shuffle(pool).slice(0, Math.max(1, Math.min(course.examQuestions, pool.length))) : shuffle(pool);
  const optionOrder = Object.fromEntries(picked.map((q) => [q.id, shuffle(asStrings(q.options).map((_, i) => i))]));
  return db.examAttempt.create({
    data: {
      userId, courseId: course.id, moduleId, kind,
      questionIds: picked.map((q) => q.id), optionOrder, answers: {},
      security: kind === "FINAL" ? course.examSecurity : 1,
      deadline: kind === "FINAL" ? new Date(Date.now() + course.examMinutes * 60_000) : null,
    },
  });
}

/** The questions as the student sees them: shuffled options, no answers, no explanations. */
export async function shownQuestions(attempt: { questionIds: unknown; optionOrder: unknown }): Promise<ShownQuestion[]> {
  const ids = asStrings(attempt.questionIds);
  const order = (attempt.optionOrder ?? {}) as Record<string, number[]>;
  const rows = await db.question.findMany({ where: { id: { in: ids } }, select: { id: true, type: true, prompt: true, options: true, marks: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id, n) => {
    const q = byId.get(id);
    if (!q) return [];
    const opts = asStrings(q.options);
    return [{ id, number: n + 1, type: q.type as QType, prompt: q.prompt, marks: q.marks, options: (order[id] ?? opts.map((_, i) => i)).map((i) => opts[i]) }];
  });
}

/** Turns what the form sent (shown positions) into original option numbers, ignoring anything not on the paper. */
export function readAnswers(attempt: { questionIds: unknown; optionOrder: unknown }, fd: FormData) {
  const ids = asStrings(attempt.questionIds);
  const order = (attempt.optionOrder ?? {}) as Record<string, number[]>;
  const out: Record<string, number[]> = {};
  for (const id of ids) {
    const shown = fd.getAll(`q_${id}`).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < (order[id]?.length ?? 0));
    if (shown.length) out[id] = [...new Set(shown.map((i) => order[id][i]))].sort();
  }
  return out;
}

/** Saves answers on an open attempt that belongs to this student and has not run out of time. */
export async function saveAnswers(userId: string, attemptId: string, answers: Record<string, number[]>) {
  const a = await db.examAttempt.findFirst({ where: { id: attemptId, userId } });
  if (!a || a.status !== "OPEN" || (await closeIfExpired(a))) return false;
  const merged = { ...((a.answers ?? {}) as Record<string, number[]>), ...answers };
  const r = await db.examAttempt.updateMany({ where: { id: a.id, status: "OPEN" }, data: { answers: merged } });
  return r.count === 1;
}

/** Marks an attempt on the server. The status check in the update means a second submit cannot mark it twice. */
export async function grade(attemptId: string, how: "SUBMITTED" | "EXPIRED" = "SUBMITTED") {
  const a = await db.examAttempt.findUnique({ where: { id: attemptId }, include: { course: true, module: true } });
  if (!a || a.status !== "OPEN") return a;
  const ids = asStrings(a.questionIds);
  const qs = await db.question.findMany({ where: { id: { in: ids } }, select: { id: true, correct: true, marks: true } });
  const answers = (a.answers ?? {}) as Record<string, number[]>;
  let score = 0, total = 0;
  for (const q of qs) {
    total += q.marks;
    const want = asInts(q.correct).sort().join(",");
    const got = (answers[q.id] ?? []).slice().sort().join(",");
    if (want && want === got) score += q.marks;
  }
  const percent = total ? Math.round((score / total) * 100) : 0;
  const mark = a.kind === "FINAL" ? a.course.examPassMark : a.module?.quizPassMark ?? 70;
  const passed = percent >= mark;
  const held = a.kind === "FINAL" && a.incidentCount >= GUARD.reviewAt;
  const done = await db.examAttempt.updateMany({
    where: { id: a.id, status: "OPEN" },
    data: { status: held ? "REVIEW" : how, submittedAt: new Date(), score, total, percent, passed },
  });
  if (done.count === 1 && passed && !held) await issueCertificateIfDue(a.userId, a.courseId);
  return db.examAttempt.findUnique({ where: { id: a.id }, include: { course: true, module: true } });
}

/** Feedback after marking: which questions were right, the right answers and explanations. Only for finished quizzes. */
export async function quizReview(attempt: { questionIds: unknown; answers: unknown }) {
  const ids = asStrings(attempt.questionIds);
  const rows = await db.question.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const answers = (attempt.answers ?? {}) as Record<string, number[]>;
  return ids.flatMap((id, n) => {
    const q = byId.get(id);
    if (!q) return [];
    const opts = asStrings(q.options);
    const want = asInts(q.correct);
    const got = answers[id] ?? [];
    return [{ number: n + 1, prompt: q.prompt, right: want.slice().sort().join(",") === got.slice().sort().join(","), yours: got.map((i) => opts[i]).filter(Boolean), correct: want.map((i) => opts[i]).filter(Boolean), explanation: q.explanation }];
  });
}

/** Records an Exam Guard event. Never ends the attempt by itself: a person decides. */
export async function recordIncident(userId: string, attemptId: string, type: string, durationMs: number) {
  if (!(INCIDENT_TYPES as readonly string[]).includes(type)) return null;
  const a = await db.examAttempt.findFirst({ where: { id: attemptId, userId, status: "OPEN", security: { gte: 2 } } });
  if (!a) return null;
  // Short focus changes (under 1.5 s) are usually screen readers, notifications or dialogs, so they are not counted.
  if ((type === "hidden" || type === "blur") && durationMs < 1500) return { count: a.incidentCount, level: "none" as const };
  await db.examIncident.create({ data: { attemptId, type, durationMs: Math.max(0, Math.min(durationMs, 86_400_000)) } });
  const up = await db.examAttempt.update({ where: { id: attemptId }, data: { incidentCount: { increment: 1 } } });
  const level = up.incidentCount >= GUARD.reviewAt ? "review" : up.incidentCount >= GUARD.finalWarnAt ? "final" : "warning";
  return { count: up.incidentCount, level };
}
