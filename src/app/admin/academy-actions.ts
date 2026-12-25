"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/mail";
import { slugify } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import type { AdminState } from "./actions";
import { commitPackage, packageCounts, parsePackage } from "@/lib/academy/importer";
import { removeAudio, storeAudio } from "@/lib/academy/audio";
import { dropImport, loadImport, saveImport } from "@/lib/academy/imports";
import { parseGhs, formatGhs } from "@/lib/academy/money";
import { grantEnrollment, issueCertificateIfDue, ACADEMY } from "@/lib/academy/core";

const s = (fd: FormData, k: string, max = 400) => String(fd.get(k) ?? "").trim().slice(0, max);
const n = (fd: FormData, k: string, min: number, max: number, d: number) => {
  const v = Math.round(Number(fd.get(k)));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
};
const on = (fd: FormData, k: string) => fd.get(k) === "on";
const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);

// ---------- Course Import Studio ----------

export async function uploadImportAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const file = fd.get("file");
  const pasted = s(fd, "pasted", 5_000_000);
  let name = "pasted.json";
  let bytes: Uint8Array;
  if (file instanceof File && file.size) {
    if (file.size > 60 * 1024 * 1024) return { ok: false, message: "Import files can be up to 60 MB." };
    name = file.name.slice(0, 200);
    bytes = new Uint8Array(await file.arrayBuffer());
  } else if (pasted) {
    name = pasted.trimStart().startsWith("#") ? "pasted.md" : "pasted.json";
    bytes = new TextEncoder().encode(pasted);
  } else {
    return { ok: false, message: "Choose a file or paste the course text.", errors: { file: "Choose a .zip, .json or .md file." } };
  }
  const pkg = parsePackage(name, bytes);
  const counts = packageCounts(pkg);
  const rec = await db.courseImport.create({ data: { userId: me.userId, fileName: name, format: pkg.format, summary: JSON.stringify({ counts, status: "preview" }) } });
  await saveImport(rec.id, pkg);
  await audit(me.userId, "academy.import_uploaded", "import", rec.id, `${name} ${counts.courses} courses`);
  redirect(`/admin/academy/import/${rec.id}`);
}

export async function commitImportAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const rec = await db.courseImport.findUnique({ where: { id } });
  const pkg = rec ? await loadImport(id) : null;
  if (!rec || !pkg) return { ok: false, message: "This import has expired. Upload the file again." };
  if (JSON.parse(rec.summary).status === "done") return { ok: false, message: "This import has already been saved." };
  const counts = packageCounts(pkg);
  if (counts.errors) return { ok: false, message: "Fix the errors listed in the preview and upload the file again." };
  const price = parseGhs(s(fd, "price", 20) || "0");
  if (price === null) return { ok: false, message: "Some fields need attention.", errors: { price: "Enter a price in cedis, for example 60." } };
  const result = await commitPackage(pkg, price, rec.id);
  await db.courseImport.update({ where: { id }, data: { summary: JSON.stringify({ counts, status: "done", result }) } });
  await dropImport(id);
  await audit(me.userId, "academy.import_saved", "import", id, `${result.length} courses`);
  revalidatePath("/admin/academy");
  redirect(`/admin/academy?imported=${result.length}`);
}

// ---------- Courses ----------

export async function newCourseAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const title = s(fd, "title", 200);
  if (title.length < 3) return { ok: false, message: "Some fields need attention.", errors: { title: "Enter a course title." } };
  let slug = slugify(title).slice(0, 80) || "course";
  for (let i = 2; await db.course.findUnique({ where: { slug } }); i++) slug = `${slugify(title).slice(0, 74)}-${i}`;
  const c = await db.course.create({ data: { title, slug, summary: "", pricePesewas: 6000, published: false, instructorName: "Tech Vision GH" } });
  await audit(me.userId, "academy.course_created", "course", c.id);
  redirect(`/admin/academy/courses/${c.id}`);
}

export async function saveCourseAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const c = await db.course.findUnique({ where: { id }, include: { _count: { select: { questions: { where: { bank: "FINAL" } } } } } });
  if (!c) return { ok: false, message: "Course not found." };
  const errors: Record<string, string> = {};
  const title = s(fd, "title", 200);
  const slug = slugify(s(fd, "slug", 80) || title).slice(0, 80);
  const price = parseGhs(s(fd, "price", 20) || "0");
  if (title.length < 3) errors.title = "Enter a course title.";
  if (!slug) errors.slug = "Enter a web address name.";
  else if (await db.course.findFirst({ where: { slug, id: { not: id } } })) errors.slug = "Another course uses this web address.";
  if (price === null) errors.price = "Enter a price in cedis, for example 60. Use 0 for a free course.";
  const published = on(fd, "published");
  const examEnabled = on(fd, "examEnabled");
  if (examEnabled && c._count.questions === 0) errors.examEnabled = "Add final examination questions before turning the examination on.";
  if (published && !s(fd, "summary", 600)) errors.summary = "A published course needs a short summary.";
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors };
  await db.course.update({
    where: { id },
    data: {
      title, slug, summary: s(fd, "summary", 600), description: s(fd, "description", 200_000), category: s(fd, "category", 80), programme: s(fd, "programme", 120),
      programmeOrder: n(fd, "programmeOrder", 0, 999, 0), level: s(fd, "level", 40) || "Beginner", audience: s(fd, "audience", 2000), prerequisites: s(fd, "prerequisites", 2000),
      objectives: lines(s(fd, "objectives", 8000)), outcomes: lines(s(fd, "outcomes", 8000)), instructorName: s(fd, "instructorName", 120) || "Tech Vision GH", durationLabel: s(fd, "durationLabel", 60),
      pricePesewas: price!, aidAvailable: on(fd, "aidAvailable"), sequential: on(fd, "sequential"), requireQuizzes: on(fd, "requireQuizzes"), published, archived: on(fd, "archived"),
      examEnabled, ...(examEnabled ? { examDraft: false } : {}), examQuestions: n(fd, "examQuestions", 1, 200, 30), examMinutes: n(fd, "examMinutes", 5, 300, 45), examPassMark: n(fd, "examPassMark", 1, 100, 75),
      examAttempts: n(fd, "examAttempts", 1, 20, 3), examRetakeHours: n(fd, "examRetakeHours", 0, 720, 24), examSecurity: n(fd, "examSecurity", 1, 2, 2),
      seoTitle: s(fd, "seoTitle", 120), seoDescription: s(fd, "seoDescription", 300),
    },
  });
  await audit(me.userId, published && !c.published ? "academy.course_published" : "academy.course_saved", "course", id);
  revalidatePath("/academy");
  revalidatePath(`/academy/courses/${slug}`);
  return { ok: true, message: published ? "Saved. The course is published." : "Saved. The course is a draft and only staff can see it." };
}

export async function deleteCourseAction(id: string) {
  const me = await requireAdmin();
  const c = await db.course.findUnique({ where: { id }, include: { _count: { select: { enrollments: true, payments: true, certificates: true } }, modules: { include: { lessons: { select: { audioFile: true } } } } } });
  if (!c) redirect("/admin/academy");
  if (c._count.enrollments || c._count.payments || c._count.certificates) redirect(`/admin/academy/courses/${id}?blocked=1`);
  for (const l of c.modules.flatMap((m) => m.lessons)) if (l.audioFile) await removeAudio(l.audioFile);
  await db.course.delete({ where: { id } });
  await audit(me.userId, "academy.course_deleted", "course", id, c.title);
  redirect("/admin/academy");
}

/** Publishes or unpublishes several courses at once, from the course list. */
export async function bulkPublishAction(fd: FormData) {
  const me = await requireStaff();
  const ids = fd.getAll("ids").map(String).slice(0, 200);
  const publish = fd.get("do") === "publish";
  if (ids.length) {
    if (publish) {
      // A course without a summary or lessons is never published by the bulk button.
      const ready = await db.course.findMany({ where: { id: { in: ids }, summary: { not: "" }, modules: { some: { lessons: { some: {} } } } }, select: { id: true } });
      await db.course.updateMany({ where: { id: { in: ready.map((r) => r.id) } }, data: { published: true, archived: false } });
    } else {
      await db.course.updateMany({ where: { id: { in: ids } }, data: { published: false } });
    }
    await audit(me.userId, publish ? "academy.bulk_published" : "academy.bulk_unpublished", "course", "", ids.join(",").slice(0, 900));
  }
  revalidatePath("/academy");
  redirect(`/admin/academy?bulk=${publish ? "published" : "unpublished"}`);
}

// ---------- Modules and lessons ----------

export async function addModuleAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const courseId = s(fd, "courseId", 40);
  const title = s(fd, "title", 200);
  if (!title) return { ok: false, message: "Some fields need attention.", errors: { title: "Enter a module title." } };
  const count = await db.courseModule.count({ where: { courseId } });
  await db.courseModule.create({ data: { courseId, title, position: count } });
  await audit(me.userId, "academy.module_added", "course", courseId);
  revalidatePath(`/admin/academy/courses/${courseId}`);
  return { ok: true, message: `Module "${title}" added.` };
}

export async function saveModuleAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const title = s(fd, "title", 200);
  if (!title) return { ok: false, message: "Enter a module title." };
  const m = await db.courseModule.update({ where: { id }, data: { title, summary: s(fd, "summary", 50_000), quizPassMark: n(fd, "quizPassMark", 1, 100, 70), position: n(fd, "position", 0, 999, 0) } });
  await audit(me.userId, "academy.module_saved", "module", id);
  revalidatePath(`/admin/academy/courses/${m.courseId}`);
  return { ok: true, message: "Module saved." };
}

export async function deleteModuleAction(id: string) {
  const me = await requireAdmin();
  const m = await db.courseModule.findUnique({ where: { id }, include: { lessons: { select: { audioFile: true } } } });
  if (!m) redirect("/admin/academy");
  for (const l of m.lessons) if (l.audioFile) await removeAudio(l.audioFile);
  await db.courseModule.delete({ where: { id } });
  await audit(me.userId, "academy.module_deleted", "module", id, m.title);
  redirect(`/admin/academy/courses/${m.courseId}`);
}

export async function addLessonAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const moduleId = s(fd, "moduleId", 40);
  const title = s(fd, "title", 200);
  if (!title) return { ok: false, message: "Enter a lesson title." };
  const count = await db.courseLesson.count({ where: { moduleId } });
  const l = await db.courseLesson.create({ data: { moduleId, title, position: count } });
  await audit(me.userId, "academy.lesson_added", "lesson", l.id);
  redirect(`/admin/academy/lessons/${l.id}`);
}

export async function saveLessonAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const l = await db.courseLesson.findUnique({ where: { id }, include: { module: { select: { courseId: true } } } });
  if (!l) return { ok: false, message: "Lesson not found." };
  const title = s(fd, "title", 200);
  const videoUrl = s(fd, "videoUrl", 500);
  const errors: Record<string, string> = {};
  if (!title) errors.title = "Enter a lesson title.";
  if (videoUrl && !/^https:\/\/\S+$/.test(videoUrl)) errors.videoUrl = "Use a full https:// address.";
  let audio: { audioFile: string; audioMime: string; audioBytes: number } | null = null;
  const file = fd.get("audio");
  if (file instanceof File && file.size) {
    const r = await storeAudio(file);
    if (!r.ok) errors.audio = r.error;
    else audio = { audioFile: r.stored, audioMime: r.mime, audioBytes: r.bytes };
  }
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors };
  const removeOld = (audio || on(fd, "removeAudio")) && l.audioFile;
  await db.courseLesson.update({
    where: { id },
    data: {
      aiDraft: false, aiBody: "", title, body: s(fd, "body", 400_000), minutes: n(fd, "minutes", 0, 600, 0), freePreview: on(fd, "freePreview"), published: on(fd, "published"), position: n(fd, "position", 0, 999, l.position),
      videoUrl, videoTranscript: s(fd, "videoTranscript", 400_000), audioTranscript: s(fd, "audioTranscript", 400_000),
      ...(audio ?? (on(fd, "removeAudio") ? { audioFile: "", audioMime: "", audioBytes: 0 } : {})),
    },
  });
  if (removeOld) await removeAudio(l.audioFile);
  await audit(me.userId, audio ? "academy.lesson_audio" : "academy.lesson_saved", "lesson", id);
  revalidatePath(`/admin/academy/lessons/${id}`);
  return { ok: true, message: audio ? "Saved, with the new audio." : "Lesson saved." };
}

export async function deleteLessonAction(id: string) {
  const me = await requireAdmin();
  const l = await db.courseLesson.findUnique({ where: { id }, include: { module: { select: { courseId: true } } } });
  if (!l) redirect("/admin/academy");
  if (l.audioFile) await removeAudio(l.audioFile);
  await db.courseLesson.delete({ where: { id } });
  await audit(me.userId, "academy.lesson_deleted", "lesson", id, l.title);
  redirect(`/admin/academy/courses/${l.module.courseId}`);
}

// ---------- Questions ----------

export async function addQuestionAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const courseId = s(fd, "courseId", 40);
  const bank = fd.get("bank") === "FINAL" ? "FINAL" : "QUIZ";
  const moduleId = bank === "QUIZ" ? s(fd, "moduleId", 40) : "";
  const type = ["single", "multiple", "truefalse"].includes(s(fd, "type", 10)) ? s(fd, "type", 10) : "single";
  const prompt = s(fd, "prompt", 4000);
  const options = type === "truefalse" ? ["True", "False"] : lines(s(fd, "options", 8000)).slice(0, 12);
  const correct = [...new Set(s(fd, "correct", 100).split(/[\s,]+/).filter(Boolean).map((x) => (/^[A-Za-z]$/.test(x) ? x.toUpperCase().charCodeAt(0) - 65 : Number(x) - 1)))].sort();
  const values = { prompt, options: s(fd, "options", 8000), correct: s(fd, "correct", 100), explanation: s(fd, "explanation", 4000) };
  const errors: Record<string, string> = {};
  if (!prompt) errors.prompt = "Enter the question.";
  if (options.length < 2) errors.options = "Enter at least two answer options, one per line.";
  if (!correct.length || correct.some((c) => !Number.isInteger(c) || c < 0 || c >= options.length)) errors.correct = "Enter the number of each correct option, for example 2, or 1, 3 for more than one.";
  else if (type !== "multiple" && correct.length > 1) errors.correct = "This question type has one correct answer.";
  if (bank === "QUIZ" && !(await db.courseModule.findFirst({ where: { id: moduleId, courseId } }))) errors.moduleId = "Choose the module this quiz question belongs to.";
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values };
  const position = await db.question.count({ where: { courseId, bank, moduleId: moduleId || null } });
  await db.question.create({ data: { courseId, moduleId: moduleId || null, bank, type, prompt, options, correct, explanation: values.explanation, marks: n(fd, "marks", 1, 20, 1), position } });
  await audit(me.userId, "academy.question_added", "course", courseId, bank);
  revalidatePath(`/admin/academy/courses/${courseId}/questions`);
  return { ok: true, message: "Question added." };
}

export async function deleteQuestionAction(id: string) {
  const me = await requireStaff();
  const q = await db.question.findUnique({ where: { id } });
  if (!q) redirect("/admin/academy");
  await db.question.delete({ where: { id } });
  await audit(me.userId, "academy.question_deleted", "question", id);
  redirect(`/admin/academy/courses/${q.courseId}/questions`);
}

// ---------- Financial aid ----------

export async function decideAidAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const a = await db.aidApplication.findUnique({ where: { id }, include: { course: true, user: true } });
  if (!a || a.status !== "PENDING") return { ok: false, message: "This application has already been decided." };
  const approve = fd.get("decision") === "approve";
  const note = s(fd, "note", 2000);
  const price = approve ? parseGhs(s(fd, "price", 20) || "0") : null;
  if (approve && (price === null || price > a.course.pricePesewas)) return { ok: false, message: "Some fields need attention.", errors: { price: `Enter the price the student will pay, from 0 to ${(a.course.pricePesewas / 100).toFixed(0)}.` } };
  await db.aidApplication.update({ where: { id }, data: { status: approve ? "APPROVED" : "DECLINED", approvedPesewas: approve ? price : null, staffNote: note, decidedAt: new Date() } });
  if (approve && price === 0) await grantEnrollment(a.userId, a.courseId, "AID");
  await audit(me.userId, approve ? "academy.aid_approved" : "academy.aid_declined", "aid", id, approve ? String(price) : "");
  const link = `${SITE_URL}/academy/courses/${a.course.slug}`;
  await notify(
    `Your financial aid application: ${a.course.title}`,
    approve
      ? [`Hello ${a.user.name},`, "", price === 0 ? `Your application was approved. ${a.course.title} is free for you and you are already enrolled.` : `Your application was approved. Your price for ${a.course.title} is now ${formatGhs(price!)}.`, note ? `\nNote from our team: ${note}` : "", "", link].join("\n")
      : [`Hello ${a.user.name},`, "", `We are sorry, we could not approve financial aid for ${a.course.title} this time.`, note ? `\nNote from our team: ${note}` : "", "", link].join("\n"),
    a.user.email,
  );
  revalidatePath("/admin/academy/aid");
  redirect(`/admin/academy/aid?done=${encodeURIComponent(approve ? `Approved and emailed ${a.user.name}.` : `Declined and emailed ${a.user.name}.`)}`);
}

// ---------- Learners ----------

export async function grantAccessAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const email = s(fd, "email", 200).toLowerCase();
  const courseId = s(fd, "courseId", 40);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.role !== "LEARNER") return { ok: false, message: "Some fields need attention.", errors: { email: "No student account uses that email. Ask them to create one first." }, values: { email } };
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) return { ok: false, message: "Choose a course.", values: { email } };
  await grantEnrollment(user.id, course.id, "ADMIN");
  await audit(me.userId, "academy.access_granted", "course", course.id, user.id);
  await notify(`You have been enrolled: ${course.title}`, [`Hello ${user.name},`, "", `You now have access to ${course.title} on ${ACADEMY}.`, `${SITE_URL}/academy/learn/${course.slug}`].join("\n"), user.email);
  return { ok: true, message: `${user.name} now has access to ${course.title}.` };
}

// ---------- Examination review and certificates ----------

export async function reviewAttemptAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireStaff();
  const id = s(fd, "id", 40);
  const note = s(fd, "note", 2000);
  const decision = fd.get("decision") === "void" ? "VOID" : "SUBMITTED";
  if (decision === "VOID" && note.length < 10) return { ok: false, message: "Some fields need attention.", errors: { note: "Explain the decision to the student. A cancelled attempt needs a reason a person has checked." } };
  const r = await db.examAttempt.updateMany({ where: { id, status: "REVIEW" }, data: { status: decision, reviewNote: note } });
  if (r.count !== 1) return { ok: false, message: "This attempt has already been reviewed." };
  const a = await db.examAttempt.findUniqueOrThrow({ where: { id }, include: { user: true, course: true } });
  if (decision === "SUBMITTED" && a.passed) await issueCertificateIfDue(a.userId, a.courseId);
  await audit(me.userId, decision === "VOID" ? "academy.attempt_voided" : "academy.attempt_released", "attempt", id);
  await notify(
    `Your examination result: ${a.course.title}`,
    [`Hello ${a.user.name},`, "", decision === "VOID" ? "After review, this examination attempt was cancelled and does not count towards your attempts." : `Your examination has been reviewed. Your result of ${a.percent}% stands${a.passed ? " and your certificate is ready" : ""}.`, note ? `\nNote from our team: ${note}` : "", "", `${SITE_URL}/academy/examinations/${a.id}`].join("\n"),
    a.user.email,
  );
  revalidatePath("/admin/academy/reviews");
  redirect(`/admin/academy/reviews?done=${decision === "VOID" ? "void" : "released"}`);
}

export async function revokeCertificateAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const code = s(fd, "code", 40);
  const reason = s(fd, "reason", 500);
  const restore = fd.get("restore") === "1";
  if (!restore && reason.length < 5) return { ok: false, message: "Some fields need attention.", errors: { reason: "Give the reason. It is shown on the verification page." } };
  const r = await db.certificate.updateMany({ where: { code }, data: restore ? { status: "VALID", statusReason: "" } : { status: "REVOKED", statusReason: reason } });
  if (!r.count) return { ok: false, message: "No certificate has that number." };
  await audit(me.userId, restore ? "academy.certificate_restored" : "academy.certificate_revoked", "certificate", code, reason);
  revalidatePath("/admin/academy/reviews");
  return { ok: true, message: restore ? `Certificate ${code} is valid again.` : `Certificate ${code} was revoked.` };
}

// ---------- Review of new content ----------

export async function approveLessonsAction(fd: FormData) {
  const me = await requireStaff();
  const ids = fd.getAll("ids").map(String).slice(0, 500);
  const where = { aiDraft: true, body: { not: "" }, ...(fd.get("all") === "1" ? {} : { id: { in: ids } }) };
  const r = await db.courseLesson.updateMany({ where, data: { aiDraft: false, published: true } });
  await audit(me.userId, "academy.ai_lessons_approved", "lesson", "", String(r.count));
  revalidatePath("/academy");
  redirect(`/admin/academy/review?lessons=${r.count}`);
}

export async function approveExamsAction(fd: FormData) {
  const me = await requireStaff();
  const ids = fd.getAll("ids").map(String).slice(0, 200);
  const courses = await db.course.findMany({ where: { examDraft: true, ...(fd.get("all") === "1" ? {} : { id: { in: ids } }) }, include: { _count: { select: { questions: { where: { bank: "FINAL" } } } } } });
  const ready = courses.filter((c) => c._count.questions > 0).map((c) => c.id);
  await db.course.updateMany({ where: { id: { in: ready } }, data: { examDraft: false, examEnabled: true } });
  await audit(me.userId, "academy.ai_exams_approved", "course", "", ready.join(",").slice(0, 900));
  revalidatePath("/academy");
  redirect(`/admin/academy/review?exams=${ready.length}`);
}

export async function approveRevisionsAction(fd: FormData) {
  const me = await requireStaff();
  const all = fd.get("all") === "1";
  const ids = fd.getAll("ids").map(String).slice(0, 500);
  const rows = await db.courseLesson.findMany({ where: { aiBody: { not: "" }, ...(all ? {} : { id: { in: ids } }) }, select: { id: true, aiBody: true } });
  for (const r of rows) await db.courseLesson.update({ where: { id: r.id }, data: { body: r.aiBody, aiBody: "", minutes: Math.max(1, Math.round(r.aiBody.split(/\s+/).length / 130)) } });
  await audit(me.userId, "academy.ai_revisions_approved", "lesson", "", String(rows.length));
  revalidatePath("/academy");
  redirect(`/admin/academy/review?revisions=${rows.length}`);
}

export async function rejectRevisionAction(id: string) {
  const me = await requireStaff();
  await db.courseLesson.updateMany({ where: { id }, data: { aiBody: "" } });
  await audit(me.userId, "academy.ai_revision_rejected", "lesson", id);
  redirect("/admin/academy/review?rejected=1");
}

// ---------- Keys and connections ----------

export async function saveKeysAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const { KEY_GROUPS, saveKey, removeKey } = await import("@/lib/stored-keys");
  const group = KEY_GROUPS.find((g) => g.id === fd.get("group"));
  if (!group) return { ok: false, message: "Unknown group." };
  const errors: Record<string, string> = {};
  const changes: [string, string][] = [];
  for (const k of group.keys) {
    const v = String(fd.get(k.name) ?? "").trim();
    if (!v) continue;
    if (v.length > 400 || /\s/.test(v)) errors[k.name] = "Paste the value exactly, with no spaces.";
    else if (k.name === "BRIDGE_SERVICE_ID" && !/^\d+$/.test(v)) errors[k.name] = "The service ID is a number.";
    else if (k.name === "GOOGLE_CLIENT_ID" && !v.endsWith(".apps.googleusercontent.com")) errors[k.name] = "A Google client ID ends in .apps.googleusercontent.com.";
    else changes.push([k.name, v]);
  }
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors };
  const remove = group.keys.filter((k) => fd.get(`remove_${k.name}`) === "on").map((k) => k.name);
  if (!changes.length && !remove.length) return { ok: false, message: "Paste at least one key, or tick a key to remove." };
  for (const [n, v] of changes) await saveKey(n as never, v);
  for (const n of remove) await removeKey(n as never);
  await audit(me.userId, "settings.keys_saved", "setting", group.id, [...changes.map(([n]) => n), ...remove.map((n) => `-${n}`)].join(","));
  revalidatePath("/admin/keys");
  return { ok: true, message: `${group.title}: ${changes.length ? `${changes.length} saved` : ""}${changes.length && remove.length ? ", " : ""}${remove.length ? `${remove.length} removed` : ""}. It works straight away; no rebuild needed.` };
}

export async function testGeminiAction(_: AdminState): Promise<AdminState> {
  await requireAdmin();
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, message: "Paste the Gemini API key first." };
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").replace(/[^a-zA-Z0-9._-]/g, "");
  try {
    const r = await fetch(`${(process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "")}/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }], generationConfig: { maxOutputTokens: 20 } }),
      signal: AbortSignal.timeout(20_000),
    });
    if (r.ok) return { ok: true, message: "Gemini answered. The Tech Vision Assistant is working." };
    return { ok: false, message: r.status === 400 || r.status === 401 || r.status === 403 ? "Google refused the key. Check that you pasted the whole Gemini API key." : r.status === 404 ? `Google does not offer the model ${model} to this key.` : `Gemini did not answer (status ${r.status}). Try again in a minute.` };
  } catch {
    return { ok: false, message: "Gemini could not be reached. Try again in a minute." };
  }
}
