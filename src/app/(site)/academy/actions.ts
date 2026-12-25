"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { createSession, destroySession, getSession, hashPassword, passwordProblems, verifyLogin } from "@/lib/auth";
import { hmac, rateLimit, safeEqual } from "@/lib/security";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/mail";
import { checkEmailCode, EMAIL_CODE_MESSAGES, emailConfigured, sendEmailCode } from "@/lib/email-code";
import type { AdminState } from "@/app/admin/actions";
import { courseOutline, enrollmentFor, grantEnrollment, issueCertificateIfDue, lessonOpen, publicCourseWhere, requireStudent } from "@/lib/academy/core";
import { finalExamRules, grade, readAnswers, saveAnswers, startAttempt } from "@/lib/academy/assessment";
import { academyGateway, normaliseGhNumber, startCoursePayment } from "@/lib/academy/payments";
import { parseGhs } from "@/lib/academy/money";
import { MOMO_NETWORKS, type MomoNetwork } from "@/lib/paylock/bridge";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return /^\/academy(\/[A-Za-z0-9/_?=&.-]*)?$/.test(s) ? s : "/academy/dashboard";
};

// ---------- Accounts ----------

export async function joinAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const next = safeNext(fd.get("next"));
  const values = { name, email };
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Enter your full name as it should appear on certificates.";
  if (!EMAIL.test(email)) errors.email = "Enter a valid email address.";
  const pw = passwordProblems(password);
  if (pw.length) errors.password = pw.join(" ");
  if (fd.get("consent") !== "on") errors.consent = "Please agree to the terms and privacy notice to create an account.";
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values };
  if (!(await rateLimit("academy-join", 5, 3600))) return { ok: false, message: "Too many accounts created from this connection. Try again in an hour.", values };
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    // Same answer as success, so the form cannot be used to find out who has an account.
    if (existing.role === "LEARNER") await notify("Your Tech Vision GH Academy account", "Someone tried to create an Academy account with this email address. You already have one: sign in at https://techvisiongh.com/academy/sign-in, or use Forgot password.", email);
    return { ok: true, message: "Check your email. If you already have an account, we sent you a sign-in link instead." };
  }
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password), role: "LEARNER", mfaMethod: "email" } });
  await audit(user.id, "academy.join", "user", user.id);
  const session = await createSession(user.id, false);
  await sendEmailCode(session, email, "academy");
  redirect(`/academy/verify-email?sent=1&next=${encodeURIComponent(next)}`);
}

export async function signInAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const next = safeNext(fd.get("next"));
  if (!(await rateLimit("academy-login", 10, 900))) return { ok: false, message: "Too many sign-in attempts. Wait 15 minutes and try again.", values: { email } };
  const res = await verifyLogin(email, password);
  if (!res.ok || res.user.role !== "LEARNER") {
    await audit(null, "academy.login_failed", "user", "", email.slice(0, 120));
    return { ok: false, message: res.ok ? "Staff accounts sign in at the dashboard." : res.reason === "locked" ? "This account is locked for 15 minutes after repeated failed attempts." : "The email address or password is not correct.", values: { email } };
  }
  const session = await createSession(res.user.id, true);
  await audit(res.user.id, "academy.login", "user", res.user.id);
  if (!res.user.emailVerifiedAt) {
    await sendEmailCode(session, res.user.email, "academy");
    redirect(`/academy/verify-email?sent=1&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function verifyEmailAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await getSession();
  if (!s || s.user.role !== "LEARNER") redirect("/academy/sign-in");
  if (!(await rateLimit("academy-verify", 10, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes." };
  const r = await checkEmailCode(s, String(fd.get("code") ?? ""));
  if (r !== "ok") return { ok: false, message: EMAIL_CODE_MESSAGES[r] };
  await db.user.update({ where: { id: s.userId }, data: { emailVerifiedAt: new Date() } });
  await audit(s.userId, "academy.email_verified", "user", s.userId);
  redirect(safeNext(fd.get("next")));
}

export async function resendCodeAction(): Promise<AdminState> {
  const s = await getSession();
  if (!s || s.user.role !== "LEARNER") redirect("/academy/sign-in");
  if (!(await rateLimit("academy-resend", 5, 900))) return { ok: false, message: "Too many codes requested. Wait 15 minutes." };
  const r = await sendEmailCode(s, s.user.email, "academy");
  return r === "sent" ? { ok: true, message: "A new code is on its way. Check your spam folder too." } : { ok: false, message: r === "unavailable" ? "Email is not working on the site right now. Please contact us." : EMAIL_CODE_MESSAGES[r] };
}

const RESET_MINUTES = 15;

export async function forgotAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, message: "Enter the email address of your account.", errors: { email: "Enter a valid email address." }, values: { email } };
  if (!(await rateLimit("academy-forgot", 5, 900))) return { ok: false, message: "Too many requests. Wait 15 minutes." };
  const user = await db.user.findUnique({ where: { email } });
  if (user?.role === "LEARNER" && (await emailConfigured())) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db.user.update({ where: { id: user.id }, data: { resetCodeHash: hmac(`reset:${user.id}:${code}`), resetExpires: new Date(Date.now() + RESET_MINUTES * 60_000), resetAttempts: 0 } });
    await notify(`Your Tech Vision GH Academy reset code: ${code}`, `Your password reset code is ${code}\n\nIt expires in ${RESET_MINUTES} minutes. If you did not ask to reset your password, ignore this email; your password has not changed.`, email);
    await audit(user.id, "academy.reset_requested", "user", user.id);
  }
  redirect(`/academy/reset-password?email=${encodeURIComponent(email)}`);
}

export async function resetAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  const password = String(fd.get("password") ?? "");
  const values = { email };
  if (!(await rateLimit("academy-reset", 10, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes.", values };
  const pw = passwordProblems(password);
  if (pw.length) return { ok: false, message: "Some fields need attention.", errors: { password: pw.join(" ") }, values };
  const user = await db.user.findUnique({ where: { email } });
  const bad = { ok: false, message: "That code is not correct or has expired. Ask for a new one.", values } as const;
  if (!user || user.role !== "LEARNER" || !user.resetCodeHash || !user.resetExpires || user.resetExpires < new Date() || user.resetAttempts >= 5) return bad;
  if (code.length !== 6 || !safeEqual(hmac(`reset:${user.id}:${code}`), user.resetCodeHash)) {
    await db.user.update({ where: { id: user.id }, data: { resetAttempts: { increment: 1 } } });
    return bad;
  }
  // Resetting also confirms the email address and signs out every other device.
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password), resetCodeHash: null, resetExpires: null, resetAttempts: 0, failedLogins: 0, lockedUntil: null, emailVerifiedAt: user.emailVerifiedAt ?? new Date() } });
  await db.session.deleteMany({ where: { userId: user.id } });
  await audit(user.id, "academy.password_reset", "user", user.id);
  await createSession(user.id, true);
  redirect("/academy/dashboard?reset=1");
}

export async function academySignOut() {
  await destroySession();
  redirect("/academy");
}

// ---------- Enrolment, payment and aid ----------

async function publishedCourse(slug: string) {
  return db.course.findFirst({ where: { slug, ...publicCourseWhere } });
}

export async function enrolFreeAction(fd: FormData) {
  const slug = String(fd.get("course") ?? "");
  const u = await requireStudent(`/academy/courses/${slug}`);
  const c = await publishedCourse(slug);
  if (!c || u.staff) redirect(`/academy/courses/${slug}`);
  const approvedAid = await db.aidApplication.findFirst({ where: { userId: u.user.id, courseId: c.id, status: "APPROVED", approvedPesewas: 0 } });
  if (c.pricePesewas > 0 && !approvedAid) redirect(`/academy/courses/${slug}`);
  await grantEnrollment(u.user.id, c.id, approvedAid ? "AID" : "FREE");
  await audit(u.user.id, "academy.enrol", "course", c.id, approvedAid ? "aid" : "free");
  redirect(`/academy/learn/${slug}`);
}

export async function startPaymentAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const slug = String(fd.get("course") ?? "");
  const u = await requireStudent(`/academy/courses/${slug}`);
  if (u.staff) return { ok: false, message: "Staff accounts cannot buy courses." };
  const c = await publishedCourse(slug);
  if (!c || c.pricePesewas <= 0) return { ok: false, message: "This course is not available for purchase." };
  if (await enrollmentFor(u.user.id, c.id)) redirect(`/academy/learn/${slug}`);
  if (!academyGateway()) return { ok: false, message: "Online payment is not switched on yet. Apply for financial aid, or contact us to pay another way." };
  if (!(await rateLimit("academy-pay", 6, 900))) return { ok: false, message: "Too many payment attempts. Wait 15 minutes." };
  const aid = await db.aidApplication.findFirst({ where: { userId: u.user.id, courseId: c.id, status: "APPROVED" }, orderBy: { decidedAt: "desc" } });
  const amount = aid?.approvedPesewas != null && aid.approvedPesewas < c.pricePesewas ? aid.approvedPesewas : c.pricePesewas;
  if (amount <= 0) redirect(`/academy/courses/${slug}`);
  const method = fd.get("method") === "momo" ? "momo" : "card";
  let momo: { number: string; network: MomoNetwork } | undefined;
  if (method === "momo" && academyGateway() === "bridge") {
    const number = normaliseGhNumber(String(fd.get("momoNumber") ?? ""));
    const network = String(fd.get("network") ?? "") as MomoNetwork;
    if (!number || !(network in MOMO_NETWORKS)) return { ok: false, message: "Some fields need attention.", errors: { momoNumber: number ? "" : "Enter a Ghana mobile money number, for example 0241234567.", network: network in MOMO_NETWORKS ? "" : "Choose your network." } };
    momo = { number, network };
  }
  const r = await startCoursePayment({ user: u.user, course: c, amountPesewas: amount, method, momo });
  if (r.kind === "error") return { ok: false, message: r.message };
  await audit(u.user.id, "academy.payment_started", "course", c.id, `${amount}`);
  if (r.kind === "redirect") redirect(r.url);
  redirect(`/academy/payment?ref=${encodeURIComponent(r.reference)}&prompt=1`);
}

export async function applyAidAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const slug = String(fd.get("course") ?? "");
  const u = await requireStudent(`/academy/courses/${slug}/financial-aid`);
  const c = await publishedCourse(slug);
  if (!c || !c.aidAvailable || u.staff) return { ok: false, message: "Financial aid is not available for this course." };
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 4000);
  const canPay = parseGhs(String(fd.get("canPay") ?? "0"));
  const errors: Record<string, string> = {};
  if (reason.length < 40) errors.reason = "Tell us a little more, in at least a few sentences.";
  if (canPay === null || canPay > c.pricePesewas) errors.canPay = "Enter an amount in cedis, from 0 up to the course price.";
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values: { reason, canPay: String(fd.get("canPay") ?? "") } };
  if (!(await rateLimit("academy-aid", 5, 3600))) return { ok: false, message: "Too many applications. Try again later." };
  const pending = await db.aidApplication.findFirst({ where: { userId: u.user.id, courseId: c.id, status: "PENDING" } });
  if (pending) return { ok: false, message: "You already have an application waiting for a decision for this course." };
  await db.aidApplication.create({ data: { userId: u.user.id, courseId: c.id, reason, canPayPesewas: canPay ?? 0 } });
  await audit(u.user.id, "academy.aid_applied", "course", c.id);
  await notify(`Financial aid application: ${c.title}`, `${u.user.name} applied for financial aid for ${c.title}. Review it in the dashboard: Academy, Financial aid.`);
  redirect(`/academy/courses/${slug}?aid=sent`);
}

// ---------- Learning ----------

export async function completeLessonAction(fd: FormData) {
  const slug = String(fd.get("course") ?? "");
  const lessonId = String(fd.get("lesson") ?? "");
  const u = await requireStudent(`/academy/learn/${slug}/${lessonId}`);
  const o = await courseOutline(slug);
  if (!o || u.staff) redirect(`/academy/learn/${slug}/${lessonId}`);
  const enrolled = await enrollmentFor(u.user.id, o.id);
  const done = new Set((await db.lessonProgress.findMany({ where: { userId: u.user.id }, select: { lessonId: true } })).map((d) => d.lessonId));
  if (!enrolled || !lessonOpen(o, lessonId, true, done).open) redirect(`/academy/courses/${slug}`);
  await db.lessonProgress.upsert({ where: { userId_lessonId: { userId: u.user.id, lessonId } }, update: {}, create: { userId: u.user.id, lessonId } });
  await db.enrollment.update({ where: { id: enrolled.id }, data: { lastLessonId: lessonId } });
  await issueCertificateIfDue(u.user.id, o.id);
  revalidatePath(`/academy/learn/${slug}`);
  const nextId = String(fd.get("next") ?? "");
  redirect(nextId ? `/academy/learn/${slug}/${nextId}` : `/academy/learn/${slug}?finished=1`);
}

async function examContext(slug: string, kind: "QUIZ" | "FINAL", moduleId: string | null) {
  const u = await requireStudent(`/academy/learn/${slug}`);
  const o = await courseOutline(slug);
  if (!o || u.staff) redirect(`/academy/courses/${slug}`);
  const enrolled = await enrollmentFor(u.user.id, o.id);
  if (!enrolled) redirect(`/academy/courses/${slug}`);
  if (kind === "QUIZ" && !o.modules.some((m) => m.id === moduleId)) redirect(`/academy/learn/${slug}`);
  return { u, o };
}

export async function startQuizAction(fd: FormData) {
  const slug = String(fd.get("course") ?? "");
  const moduleId = String(fd.get("module") ?? "");
  const { u, o } = await examContext(slug, "QUIZ", moduleId);
  const a = await startAttempt(u.user.id, o, "QUIZ", moduleId);
  redirect(a ? `/academy/examinations/${a.id}` : `/academy/learn/${slug}`);
}

export async function startExamAction(fd: FormData) {
  const slug = String(fd.get("course") ?? "");
  const { u, o } = await examContext(slug, "FINAL", null);
  if (fd.get("rules") !== "on") redirect(`/academy/examinations/start/${slug}?rules=1`);
  const { progressFor } = await import("@/lib/academy/core");
  const p = await progressFor(u.user.id, o);
  const rules = await finalExamRules(u.user.id, o);
  if (!p.examOn || !p.examEligible || rules.passed || rules.left <= 0 || rules.waitUntil) redirect(`/academy/examinations/start/${slug}`);
  const a = await startAttempt(u.user.id, o, "FINAL", null);
  await audit(u.user.id, "academy.exam_started", "course", o.id, a?.id ?? "");
  redirect(a ? `/academy/examinations/${a.id}` : `/academy/examinations/start/${slug}`);
}

export async function submitAttemptAction(fd: FormData) {
  const id = String(fd.get("attempt") ?? "");
  const u = await requireStudent("/academy/examinations");
  const a = await db.examAttempt.findFirst({ where: { id, userId: u.user.id } });
  if (!a) redirect("/academy/examinations");
  if (a.status === "OPEN") {
    await saveAnswers(u.user.id, a.id, readAnswers(a, fd));
    await grade(a.id, "SUBMITTED");
    await audit(u.user.id, a.kind === "FINAL" ? "academy.exam_submitted" : "academy.quiz_submitted", "attempt", a.id);
  }
  redirect(`/academy/examinations/${a.id}?done=1`);
}

export async function certificateNameAction(fd: FormData) {
  const u = await requireStudent("/academy/certificates");
  const code = String(fd.get("code") ?? "");
  const show = fd.get("showName") === "on";
  await db.certificate.updateMany({ where: { code, userId: u.user.id }, data: { showName: show } });
  revalidatePath(`/academy/certificates/${code}`);
  redirect(`/academy/certificates/${code}?saved=1`);
}

export async function testPaymentAction(fd: FormData) {
  const { testModeOn } = await import("@/lib/paylock/providers");
  const ref = String(fd.get("ref") ?? "");
  const u = await requireStudent("/academy/dashboard");
  const p = await db.coursePayment.findFirst({ where: { reference: ref, userId: u.user.id, provider: "test" } });
  if (!p || !testModeOn()) redirect("/academy/dashboard");
  const { confirmCoursePayment } = await import("@/lib/academy/payments");
  await confirmCoursePayment(ref, fd.get("outcome") === "success" ? "success" : "failed");
  redirect(`/academy/payment?ref=${encodeURIComponent(ref)}`);
}
