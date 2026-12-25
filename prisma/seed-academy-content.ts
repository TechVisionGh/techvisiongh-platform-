import { readFileSync } from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

type Lesson = { course: string; module: string; lesson: string; body: string };
type Q = { id: string; prompt: string; options: string[]; correct: number | number[]; type?: string; explanation?: string };
type Exam = { course: string; questions: Q[] };

/**
 * Applies AI-written lessons and examination banks to the imported courses, once.
 * Lessons are filled only where they are still empty or very short, and stay hidden (aiDraft) until approved.
 * Examination questions are added with the examination switched off (examDraft) until approved.
 * Returns false when the courses have not been imported yet, so the step runs again on a later deploy.
 */
export async function seedAcademyContent(db: PrismaClient) {
  const file = JSON.parse(readFileSync(path.join(__dirname, "academy-content-v1.json"), "utf8")) as { lessons: Lesson[]; exams: Exam[] };
  const found = await db.course.count({ where: { externalId: { in: file.exams.map((e) => e.course) } } });
  if (!found) return false;
  for (const l of file.lessons) {
    const course = await db.course.findUnique({ where: { externalId: l.course } });
    if (!course) continue;
    const mod = await db.courseModule.findUnique({ where: { courseId_externalId: { courseId: course.id, externalId: l.module } } });
    if (!mod) continue;
    const row = await db.courseLesson.findUnique({ where: { moduleId_externalId: { moduleId: mod.id, externalId: l.lesson } } });
    if (!row || row.body.trim().length >= 120) continue;
    await db.courseLesson.update({ where: { id: row.id }, data: { body: l.body, aiDraft: true, published: false, minutes: Math.max(1, Math.round(l.body.split(/\s+/).length / 130)) } });
  }
  for (const e of file.exams) {
    const course = await db.course.findUnique({ where: { externalId: e.course } });
    if (!course) continue;
    for (const [i, q] of e.questions.entries()) {
      const correct = Array.isArray(q.correct) ? q.correct : [q.correct];
      const data = { bank: "FINAL", moduleId: null, type: q.type === "multiple" ? "multiple" : "single", position: i, prompt: q.prompt, options: q.options, correct, explanation: q.explanation ?? "", marks: 1 };
      await db.question.upsert({ where: { courseId_externalId: { courseId: course.id, externalId: `ai-exam:${q.id}` } }, update: {}, create: { ...data, courseId: course.id, externalId: `ai-exam:${q.id}` } });
    }
    if (!course.examEnabled) {
      const n = e.questions.length;
      await db.course.update({ where: { id: course.id }, data: { examDraft: true, examQuestions: Math.min(10, n), examMinutes: 20, examPassMark: 70, examAttempts: 3, examRetakeHours: 24, examSecurity: 2 } });
    }
  }
  return true;
}

/**
 * Fuller versions of short lessons. Stored as a proposed revision (aiBody); the live text is unchanged
 * until an administrator approves it on the review page. Skips lessons that were already lengthened by hand.
 */
export async function seedAcademyContentV2(db: PrismaClient) {
  const file = JSON.parse(readFileSync(path.join(__dirname, "academy-content-v2.json"), "utf8")) as { lessons: Lesson[] };
  const found = await db.course.count({ where: { externalId: { in: [...new Set(file.lessons.map((l) => l.course))] } } });
  if (!found) return false;
  for (const l of file.lessons) {
    const course = await db.course.findUnique({ where: { externalId: l.course } });
    if (!course) continue;
    const mod = await db.courseModule.findUnique({ where: { courseId_externalId: { courseId: course.id, externalId: l.module } } });
    if (!mod) continue;
    const row = await db.courseLesson.findUnique({ where: { moduleId_externalId: { moduleId: mod.id, externalId: l.lesson } } });
    if (!row || row.body.trim().length >= 600 || row.aiBody) continue;
    await db.courseLesson.update({ where: { id: row.id }, data: { aiBody: l.body } });
  }
  return true;
}
