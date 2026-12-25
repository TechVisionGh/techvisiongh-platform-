import "server-only";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession, isStaff } from "@/lib/auth";
import { notify } from "@/lib/mail";
import { SITE_URL } from "@/lib/site";
import { certificateCode } from "./codes";

export const ACADEMY = "Tech Vision GH Academy";

/** The signed-in student, or null. Staff who have finished two-step sign-in count as previewers. */
export async function academyUser() {
  const s = await getSession();
  if (!s) return null;
  if (isStaff(s.user.role)) return s.mfaPassed && s.user.mfaEnabled ? { session: s, user: s.user, staff: true as const } : null;
  if (s.user.role !== "LEARNER") return null;
  return { session: s, user: s.user, staff: false as const };
}

/** For student pages: signed in and email confirmed. */
export async function requireStudent(next = "/academy/dashboard") {
  const u = await academyUser();
  if (!u) redirect(`/academy/sign-in?next=${encodeURIComponent(next)}`);
  if (!u.staff && !u.user.emailVerifiedAt) redirect(`/academy/verify-email?next=${encodeURIComponent(next)}`);
  return u;
}

export const publicCourseWhere = { published: true, archived: false } as const;

/**
 * A course with its modules and lessons in order, without the bodies. includeUnpublished also finds draft courses;
 * hidden lessons are included only when includeHidden is true (staff previews), never for progress or certificates.
 */
export async function courseOutline(slug: string, includeUnpublished = false, includeHidden = includeUnpublished) {
  return db.course.findFirst({
    where: { slug, ...(includeUnpublished ? {} : publicCourseWhere) },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: { where: includeHidden ? {} : { published: true }, orderBy: { position: "asc" }, select: { id: true, title: true, minutes: true, freePreview: true, position: true, audioFile: true, videoUrl: true } },
          _count: { select: { questions: true } },
        },
      },
      _count: { select: { questions: { where: { bank: "FINAL" } } } },
    },
  });
}
export type Outline = NonNullable<Awaited<ReturnType<typeof courseOutline>>>;

export const flatLessons = (o: Outline) => o.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleTitle: m.title })));

export async function enrollmentFor(userId: string, courseId: string) {
  return db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } });
}

/** Everything the student page needs: done lessons, quiz passes, exam state and whether a certificate is due. */
export async function progressFor(userId: string, o: Outline) {
  const lessons = flatLessons(o);
  const [done, quizPasses, examAttempts, cert] = await Promise.all([
    db.lessonProgress.findMany({ where: { userId, lessonId: { in: lessons.map((l) => l.id) } }, select: { lessonId: true } }),
    db.examAttempt.findMany({ where: { userId, courseId: o.id, kind: "QUIZ", passed: true }, select: { moduleId: true } }),
    db.examAttempt.findMany({ where: { userId, courseId: o.id, kind: "FINAL" }, orderBy: { startedAt: "desc" } }),
    db.certificate.findUnique({ where: { userId_courseId: { userId, courseId: o.id } } }),
  ]);
  const doneSet = new Set(done.map((d) => d.lessonId));
  const passedModules = new Set(quizPasses.map((q) => q.moduleId));
  const quizModules = o.modules.filter((m) => m._count.questions > 0);
  const lessonsDone = lessons.filter((l) => doneSet.has(l.id)).length;
  const allLessons = lessons.length > 0 && lessonsDone === lessons.length;
  const quizzesOk = !o.requireQuizzes || quizModules.every((m) => passedModules.has(m.id));
  const examOn = o.examEnabled && o._count.questions > 0;
  const examPassed = examAttempts.find((a) => a.passed && (a.status === "SUBMITTED" || a.status === "EXPIRED")) ?? null;
  const examHeld = examAttempts.find((a) => a.passed && a.status === "REVIEW") ?? null;
  const next = lessons.find((l) => !doneSet.has(l.id)) ?? null;
  return {
    lessons, doneSet, passedModules, quizModules, lessonsDone, total: lessons.length,
    percent: lessons.length ? Math.round((lessonsDone / lessons.length) * 100) : 0,
    allLessons, quizzesOk, examOn, examAttempts, examPassed, examHeld, next, cert,
    examEligible: allLessons && quizzesOk,
    complete: allLessons && quizzesOk && (!examOn || !!examPassed),
  };
}

/** A lesson is open when it is a free preview, or the student is enrolled and (for sequential courses) has finished the lessons before it. */
export function lessonOpen(o: Outline, lessonId: string, enrolled: boolean, doneSet: Set<string>, staff = false) {
  const list = flatLessons(o);
  const i = list.findIndex((l) => l.id === lessonId);
  if (i < 0) return { open: false, reason: "missing" as const };
  if (staff) return { open: true as const, reason: "staff" as const };
  if (!enrolled) return list[i].freePreview ? { open: true as const, reason: "preview" as const } : { open: false, reason: "enrol" as const };
  if (o.sequential && list.slice(0, i).some((l) => !doneSet.has(l.id))) return { open: false, reason: "sequence" as const };
  return { open: true as const, reason: "enrolled" as const };
}

/**
 * Issues the certificate once every requirement is met. Safe to call many times: the
 * (userId, courseId) unique key means a second call never creates a second certificate.
 */
export async function issueCertificateIfDue(userId: string, courseId: string) {
  const course = await db.course.findUnique({ where: { id: courseId }, select: { slug: true } });
  if (!course) return null;
  const o = await courseOutline(course.slug, true, false);
  if (!o) return null;
  const p = await progressFor(userId, o);
  if (p.cert) return p.cert;
  if (!p.complete) return null;
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const grade = p.examPassed?.percent ?? null;
  let cert = null;
  for (let i = 0; i < 5 && !cert; i++) {
    try {
      cert = await db.certificate.create({
        data: { code: certificateCode(), userId, courseId, recipientName: user.name, courseTitle: o.title, grade, kind: p.examOn ? "Achievement" : "Completion" },
      });
    } catch (e) {
      const existing = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
      if (existing) return existing;
      if (i === 4) throw e;
    }
  }
  await db.enrollment.updateMany({ where: { userId, courseId, completedAt: null }, data: { completedAt: new Date() } });
  if (cert) {
    await notify(
      `Your ${ACADEMY} certificate: ${o.title}`,
      [`Congratulations, ${user.name}.`, "", `You have completed ${o.title}.`, `Certificate number: ${cert.code}`, `View or print it: ${SITE_URL}/academy/certificates/${cert.code}`, `Anyone can check it at ${SITE_URL}/academy/verify`].join("\n"),
      user.email,
    );
  }
  return cert;
}

export async function grantEnrollment(userId: string, courseId: string, source: "FREE" | "PAID" | "AID" | "ADMIN") {
  return db.enrollment.upsert({ where: { userId_courseId: { userId, courseId } }, update: {}, create: { userId, courseId, source } });
}
