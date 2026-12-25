import "server-only";
import { unzipSync, strFromU8 } from "fflate";
import { db } from "@/lib/db";
import { slugify } from "@/lib/content";

/**
 * Course Import Studio. Accepts:
 *  - the Academy JSON format (schemaVersion "1.0"), one course or many: see /academy-import-schema.json
 *  - a ZIP holding a course.json in that format
 *  - a ZIP in the "content_manifest.json + section_/module_/lesson_ folders" layout (each section becomes a course)
 *  - Markdown: "# Course", "## Module", "### Lesson"
 * Nothing is saved until the preview has been reviewed. Everything is saved unpublished.
 */

/** The instructor shown on every course unless a package or an administrator names another. */
export const INSTRUCTOR = "Tech Vision GH";

export type ImportQuestion = { id: string; type: "single" | "multiple" | "truefalse"; prompt: string; options: string[]; correct: number[]; explanation: string; marks: number; difficulty: string };
export type ImportLesson = { id: string; title: string; content: string; minutes: number; freePreview: boolean; audioTranscript: string };
export type ImportModule = { id: string; title: string; summary: string; passMark: number; lessons: ImportLesson[]; quiz: ImportQuestion[] };
export type ImportCourse = {
  id: string; slug: string; title: string; summary: string; description: string; category: string; programme: string; programmeOrder: number;
  level: string; audience: string; prerequisites: string; objectives: string[]; outcomes: string[]; instructor: string; duration: string;
  pricePesewas: number | null; sequential: boolean; requireQuizzes: boolean; modules: ImportModule[];
  exam: { questionsPerAttempt: number; minutes: number; passMark: number; attempts: number; retakeHours: number; security: number; questions: ImportQuestion[] } | null;
};
export type Issue = { level: "error" | "warning"; where: string; message: string };
export type ImportPackage = { format: string; courses: ImportCourse[]; issues: Issue[] };

const str = (v: unknown, max = 100_000) => (typeof v === "string" ? v : v == null ? "" : String(v)).trim().slice(0, max);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : d);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const idOf = (v: unknown, fallback: string) => (str(v, 120) || fallback).toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 120);

/** How many lessons at the start of every course anyone can read before paying. */
export const FREE_LESSONS = 2;

/** Marks the first lessons of a course (with text) as free previews. */
function markFreeLessons(modules: ImportModule[]) {
  let left = FREE_LESSONS;
  for (const m of modules) for (const l of m.lessons) { l.freePreview = left > 0 && !!l.content.trim(); if (l.freePreview) left--; }
}

// ---------- Academy JSON ----------

function readQuestion(q: Record<string, unknown>, where: string, i: number, issues: Issue[]): ImportQuestion | null {
  const prompt = str(q.prompt ?? q.question, 4000);
  let type = str(q.type, 20).toLowerCase().replace(/[-_ ]/g, "") as string;
  type = type === "truefalse" || type === "boolean" ? "truefalse" : type === "multiple" || type === "multipleanswer" || type === "multi" ? "multiple" : "single";
  let options = arr(q.options ?? q.answers ?? q.choices).map((o) => str(typeof o === "object" && o ? (o as Record<string, unknown>).text : o, 1000)).filter(Boolean);
  if (type === "truefalse" && options.length === 0) options = ["True", "False"];
  const raw = q.correct ?? q.answer ?? q.correctAnswer ?? q.correctAnswers;
  const toIndex = (c: unknown): number => {
    if (typeof c === "number") return c;
    const s = str(c, 1000);
    if (/^\d+$/.test(s)) return Number(s);
    if (/^[A-Za-z]$/.test(s) && options.length <= 26) return s.toUpperCase().charCodeAt(0) - 65;
    if (type === "truefalse" && /^(true|false)$/i.test(s)) return /^true$/i.test(s) ? 0 : 1;
    return options.findIndex((o) => o.toLowerCase() === s.toLowerCase());
  };
  const correct = [...new Set((Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]).map(toIndex))].sort();
  const at = `${where}, question ${i + 1}`;
  if (!prompt) { issues.push({ level: "error", where: at, message: "The question has no text." }); return null; }
  if (options.length < 2) { issues.push({ level: "error", where: at, message: "A question needs at least two answer options." }); return null; }
  if (!correct.length || correct.some((c) => c < 0 || c >= options.length)) { issues.push({ level: "error", where: at, message: "The correct answer is missing or does not match any option." }); return null; }
  if (type !== "multiple" && correct.length > 1) { issues.push({ level: "error", where: at, message: "This question has one answer but more than one is marked correct. Use type \"multiple\"." }); return null; }
  if (!str(q.explanation)) issues.push({ level: "warning", where: at, message: "No explanation for the answer." });
  return { id: idOf(q.id, `q${i + 1}`), type: type as ImportQuestion["type"], prompt, options, correct, explanation: str(q.explanation, 4000), marks: Math.max(1, Math.min(20, Math.round(num(q.marks, 1)))), difficulty: str(q.difficulty, 12) };
}

function questions(list: unknown, where: string, issues: Issue[]) {
  const out = arr(list).flatMap((q, i) => {
    const r = readQuestion((q ?? {}) as Record<string, unknown>, where, i, issues);
    return r ? [r] : [];
  });
  const seen = new Set<string>();
  for (const q of out) {
    const key = q.prompt.toLowerCase().replace(/\W+/g, " ").trim();
    if (seen.has(key)) issues.push({ level: "warning", where, message: `Duplicate question: "${q.prompt.slice(0, 80)}"` });
    seen.add(key);
  }
  const ids = new Set<string>();
  for (const q of out) {
    if (ids.has(q.id)) { issues.push({ level: "error", where, message: `Two questions share the id "${q.id}".` }); }
    ids.add(q.id);
  }
  return out;
}

const pass = (v: unknown, d: number, where: string, issues: Issue[]) => {
  const n = Math.round(num(v, d));
  if (n < 1 || n > 100) { issues.push({ level: "error", where, message: `Pass mark ${n} is not between 1 and 100.` }); return d; }
  return n;
};

function readCourse(c: Record<string, unknown>, i: number, issues: Issue[], programme = ""): ImportCourse {
  const title = str(c.title, 200);
  const where = title || `Course ${i + 1}`;
  if (!title) issues.push({ level: "error", where, message: "The course has no title." });
  const modules = arr(c.modules).map((mRaw, mi) => {
    const m = (mRaw ?? {}) as Record<string, unknown>;
    const mt = str(m.title, 200) || `Module ${mi + 1}`;
    const mw = `${where} › ${mt}`;
    const lessons = arr(m.lessons).map((lRaw, li) => {
      const l = (lRaw ?? {}) as Record<string, unknown>;
      const lt = str(l.title, 200);
      const content = str(l.content ?? l.body ?? l.markdown, 400_000);
      if (!lt) issues.push({ level: "error", where: `${mw}, lesson ${li + 1}`, message: "The lesson has no title." });
      if (!content) issues.push({ level: "warning", where: `${mw} › ${lt || `lesson ${li + 1}`}`, message: "The lesson has no content." });
      return { id: idOf(l.id, `l${li + 1}`), title: lt || `Lesson ${li + 1}`, content, minutes: Math.max(0, Math.round(num(l.minutes ?? l.durationMinutes, 0))), freePreview: l.freePreview === true || l.preview === true, audioTranscript: str(l.audioTranscript) };
    });
    if (!lessons.length) issues.push({ level: "warning", where: mw, message: "The module has no lessons." });
    const quiz = (m.quiz ?? {}) as Record<string, unknown>;
    return { id: idOf(m.id, `m${mi + 1}`), title: mt, summary: str(m.summary ?? m.description, 50_000), passMark: pass(quiz.passMark ?? m.passMark, 70, mw, issues), lessons, quiz: questions(quiz.questions ?? m.questions, `${mw} quiz`, issues) };
  });
  if (!modules.length) issues.push({ level: "error", where, message: "The course has no modules." });
  if (!modules.some((m) => m.lessons.some((l) => l.freePreview))) markFreeLessons(modules);
  const ex = (c.finalExamination ?? c.finalExam ?? c.exam) as Record<string, unknown> | undefined;
  const examQs = ex ? questions(ex.questions ?? ex.questionBank, `${where} final examination`, issues) : [];
  const per = ex ? Math.round(num(ex.questionsPerAttempt ?? ex.questionsPresented, Math.min(30, examQs.length))) : 0;
  if (ex && examQs.length && per > examQs.length) issues.push({ level: "error", where: `${where} final examination`, message: `It asks for ${per} questions per attempt but the bank has only ${examQs.length}.` });
  const priceGhs = c.priceGhs ?? c.price;
  const price = priceGhs === undefined || priceGhs === null || priceGhs === "" ? null : Math.round(num(priceGhs, 0) * 100);
  const cert = (c.certification ?? {}) as Record<string, unknown>;
  const id = idOf(c.id, slugify(title) || `course-${i + 1}`);
  return {
    id, slug: slugify(str(c.slug, 80) || title).slice(0, 80) || id, title: title || `Course ${i + 1}`,
    summary: str(c.summary ?? c.shortDescription, 600) || str(c.description, 600).split("\n")[0].slice(0, 300),
    description: str(c.description, 100_000), category: str(c.category, 80), programme: str(c.programme, 120) || programme, programmeOrder: Math.round(num(c.programmeOrder ?? c.order, i + 1)),
    level: str(c.level, 40) || "Beginner", audience: str(c.audience ?? c.targetAudience, 2000), prerequisites: arr(c.prerequisites).map((x) => str(x, 400)).join("\n") || str(c.prerequisites, 2000),
    objectives: arr(c.objectives).map((x) => str(x, 400)).filter(Boolean), outcomes: arr(c.outcomes ?? c.learningOutcomes).map((x) => str(x, 400)).filter(Boolean),
    instructor: str(c.instructor, 120) || INSTRUCTOR, duration: str(c.duration ?? c.estimatedDuration, 60), pricePesewas: price, sequential: c.sequential === true,
    requireQuizzes: cert.requireQuizzes !== false, modules,
    exam: ex && examQs.length ? { questionsPerAttempt: Math.max(1, Math.min(per || examQs.length, examQs.length)), minutes: Math.max(5, Math.round(num(ex.durationMinutes ?? ex.minutes, 45))), passMark: pass(ex.passMark, 75, `${where} final examination`, issues), attempts: Math.max(1, Math.round(num(ex.attempts ?? ex.maxAttempts, 3))), retakeHours: Math.max(0, Math.round(num(ex.retakeHours ?? ex.retakeWaitHours, 24))), security: Math.min(2, Math.max(1, Math.round(num(ex.security ?? ex.securityLevel, 2)))), questions: examQs } : null,
  };
}

function fromJson(j: Record<string, unknown>, issues: Issue[]): ImportCourse[] {
  if (j.schemaVersion && !/^1(\.\d+)?$/.test(str(j.schemaVersion))) issues.push({ level: "warning", where: "Package", message: `Schema version ${str(j.schemaVersion)} is newer than this importer (1.0). Check the preview carefully.` });
  const programme = str(j.programme, 120);
  const list = Array.isArray(j.courses) ? j.courses : j.course ? [j.course] : [j];
  return list.map((c, i) => readCourse((c ?? {}) as Record<string, unknown>, i, issues, programme));
}

// ---------- "content_manifest.json" folder layout ----------

const STEP = /^(press|tab|shift tab|down arrow|up arrow|left arrow|right arrow|arrow|type|select|choose|open|go to|navigate|activate|repeat|hold|enter|hit|use|click|right-click|close|move|find|locate|check|uncheck|then|finally|now)\b/i;

/** Plain text lessons to Markdown: paragraphs, and a numbered list for runs of steps after a line ending in ":". */
export function textToMarkdown(text: string) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim());
  const out: string[] = [];
  let inSteps = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l) { inSteps = false; continue; }
    const esc = l.replace(/^([#>*+-]|\d+[.)])(\s)/, "\\$1$2");
    if (STEP.test(l) && (inSteps || /:\s*$/.test(lines[i - 1] ?? "") )) {
      out.push(`${inSteps ? "" : "\n"}1. ${esc}`);
      inSteps = true;
    } else {
      inSteps = false;
      out.push(`\n${esc}`);
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** "Module 1.2.1: Basic settings" heading line: returns the title and the rest. */
function splitHeading(text: string) {
  const t = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const [first, ...rest] = t.split("\n");
  const m = /^(?:module|section|lesson)\s+[\d.]+\s*:\s*(.+)$/i.exec(first.trim());
  return m ? { title: m[1].trim(), body: rest.join("\n").trim() } : { title: "", body: t.trim() };
}

const ord = (name: string) => Number(/_(\d+)/.exec(name)?.[1] ?? 0);

function fromManifestZip(files: Record<string, Uint8Array>, issues: Issue[]): ImportCourse[] {
  const names = Object.keys(files);
  const root = names.find((n) => n.endsWith("content_manifest.json"))!.replace(/content_manifest\.json$/, "");
  const manifest = JSON.parse(strFromU8(files[root + "content_manifest.json"])) as { course?: Record<string, unknown> };
  const top = (manifest.course ?? {}) as Record<string, unknown>;
  const programme = str(top.title, 120) || "Course programme";
  const secs = arr(top.sections) as Record<string, unknown>[];
  const read = (p: string) => (files[p] ? strFromU8(files[p]) : "");
  const sectionDirs = [...new Set(names.filter((n) => n.startsWith(root + "section_")).map((n) => n.slice(root.length).split("/")[0]))].sort((a, b) => ord(a) - ord(b));
  return sectionDirs.map((dir, si) => {
    const meta = secs.find((s) => Number(s.order) === ord(dir)) ?? secs[si] ?? {};
    const title = str(meta.title, 200) || splitHeading(read(`${root}${dir}/section_description.txt`)).title || dir;
    const desc = splitHeading(read(`${root}${dir}/section_description.txt`)).body || str(meta.description);
    const modDirs = [...new Set(names.filter((n) => n.startsWith(`${root}${dir}/module_`)).map((n) => n.slice(root.length + dir.length + 1).split("/")[0]))].sort((a, b) => ord(a) - ord(b));
    const metaMods = arr(meta.modules) as Record<string, unknown>[];
    const sectionNo = str(meta.number) || String(ord(dir));
    const where = `${programme} › ${title}`;
    const modules: ImportModule[] = modDirs.map((md, mi) => {
      const mm = metaMods.find((x) => Number(x.order) === ord(md)) ?? metaMods[mi] ?? {};
      const mdesc = splitHeading(read(`${root}${dir}/${md}/module_description.txt`));
      const mtitle = str(mm.title, 200) || mdesc.title || md;
      const lessonFiles = names.filter((n) => n.startsWith(`${root}${dir}/${md}/lesson_`) && n.endsWith(".txt")).sort((a, b) => ord(a.split("/").pop()!) - ord(b.split("/").pop()!));
      const lessons = lessonFiles.map((lf, li) => {
        const { title: lt, body } = splitHeading(read(lf));
        const fileTitle = lf.split("/").pop()!.replace(/^lesson_\d+_/, "").replace(/\.txt$/, "").replace(/_/g, " ");
        if (!body) issues.push({ level: "warning", where: `${where} › ${mtitle} › ${lt || fileTitle}`, message: "The lesson file is empty." });
        const words = body.split(/\s+/).filter(Boolean).length;
        return { id: `s${sectionNo}-m${ord(md)}-l${ord(lf.split("/").pop()!)}`, title: (lt || fileTitle).slice(0, 200), content: textToMarkdown(body), minutes: Math.max(1, Math.round(words / 130)), freePreview: mi === 0 && li === 0, audioTranscript: "" };
      });
      // The module's own text is teaching material too: it becomes an introduction lesson (or the only lesson).
      const introWords = mdesc.body.split(/\s+/).filter(Boolean).length;
      if (introWords >= 25 || (!lessons.length && introWords)) {
        lessons.unshift({ id: `s${sectionNo}-m${ord(md)}-l0`, title: lessons.length ? `Introduction to ${mtitle}` : mtitle, content: textToMarkdown(mdesc.body), minutes: Math.max(1, Math.round(introWords / 130)), freePreview: false, audioTranscript: "" });
      }
      if (!lessons.length) issues.push({ level: "warning", where: `${where} › ${mtitle}`, message: "The module has no lessons." });
      const firstSentence = (mdesc.body.split("\n").find((x) => x.trim().length > 30) ?? "").trim();
      return { id: `s${sectionNo}-m${ord(md)}`, title: mtitle, summary: firstSentence.length > 300 ? `${firstSentence.slice(0, 297).replace(/\s+\S*$/, "")}…` : firstSentence, passMark: 70, lessons, quiz: [] };
    });
    markFreeLessons(modules);
    if (!modules.some((m) => m.quiz.length)) issues.push({ level: "warning", where, message: "No quiz questions yet. Students can complete it by finishing every lesson." });
    return {
      id: `${slugify(programme).slice(0, 60)}-s${sectionNo}`, slug: slugify(title).slice(0, 80), title, summary: desc.split("\n").find((l) => l.trim().length > 40)?.trim().slice(0, 300) ?? title,
      description: textToMarkdown(desc), category: "Assistive technology", programme, programmeOrder: ord(dir), level: "Beginner", audience: "Blind and visually impaired computer users",
      prerequisites: "", objectives: [], outcomes: [], instructor: INSTRUCTOR, duration: "", pricePesewas: null, sequential: false, requireQuizzes: true, modules, exam: null,
    };
  });
}

// ---------- Markdown ----------

function fromMarkdown(md: string, issues: Issue[]): ImportCourse[] {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const course: Record<string, unknown> = { title: "", description: "", modules: [] as Record<string, unknown>[] };
  let mod: Record<string, unknown> | null = null;
  let lesson: Record<string, unknown> | null = null;
  const desc: string[] = [];
  for (const l of lines) {
    if (/^# /.test(l)) course.title = l.slice(2).trim();
    else if (/^## /.test(l)) { mod = { title: l.slice(3).trim(), lessons: [] }; (course.modules as unknown[]).push(mod); lesson = null; }
    else if (/^### /.test(l)) { lesson = { title: l.slice(4).trim(), content: "" }; if (!mod) { mod = { title: "Module 1", lessons: [] }; (course.modules as unknown[]).push(mod); } (mod.lessons as unknown[]).push(lesson); }
    else if (lesson) lesson.content = `${lesson.content}${l}\n`;
    else desc.push(l);
  }
  course.description = desc.join("\n").trim();
  return [readCourse(course, 0, issues)];
}

// ---------- Entry ----------

export function parsePackage(fileName: string, bytes: Uint8Array): ImportPackage {
  const issues: Issue[] = [];
  const lower = fileName.toLowerCase();
  try {
    if (lower.endsWith(".zip") || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
      let files: Record<string, Uint8Array>;
      try {
        files = unzipSync(bytes, { filter: (f) => !f.name.includes("..") && !f.name.startsWith("__MACOSX/") && f.originalSize < 50 * 1024 * 1024 });
      } catch {
        return { format: "zip", courses: [], issues: [{ level: "error", where: "File", message: "The ZIP file could not be opened." }] };
      }
      const names = Object.keys(files).filter((n) => !n.endsWith("/"));
      if (names.length > 5000) return { format: "zip", courses: [], issues: [{ level: "error", where: "File", message: "The ZIP holds more than 5,000 files." }] };
      if (names.some((n) => n.endsWith("content_manifest.json"))) return { format: "folders", courses: fromManifestZip(files, issues), issues };
      const json = names.find((n) => /(^|\/)course\.json$/i.test(n)) ?? names.find((n) => n.toLowerCase().endsWith(".json"));
      if (json) return { format: "zip-json", courses: fromJson(JSON.parse(strFromU8(files[json])), issues), issues };
      const md = names.find((n) => /\.(md|markdown)$/i.test(n));
      if (md) return { format: "zip-md", courses: fromMarkdown(strFromU8(files[md]), issues), issues };
      const unsupported = names.find((n) => /imsmanifest\.xml$/i.test(n)) ? "SCORM packages are not supported yet." : "No course.json, content_manifest.json or Markdown file was found.";
      return { format: "zip", courses: [], issues: [{ level: "error", where: "File", message: unsupported }] };
    }
    const text = strFromU8(bytes);
    if (lower.endsWith(".json") || /^\s*[{[]/.test(text)) return { format: "json", courses: fromJson(JSON.parse(text), issues), issues };
    if (/\.(md|markdown|txt)$/.test(lower)) return { format: "markdown", courses: fromMarkdown(text, issues), issues };
    return { format: "unknown", courses: [], issues: [{ level: "error", where: "File", message: "Use a .json, .zip or .md file. Word, PDF and SCORM imports are not supported yet: paste the text into Markdown or ask an AI assistant to convert it to the JSON format." }] };
  } catch (e) {
    return { format: "unknown", courses: [], issues: [{ level: "error", where: "File", message: `The file could not be read: ${e instanceof Error ? e.message.slice(0, 200) : "unknown error"}.` }] };
  }
}

export const packageCounts = (p: ImportPackage) => ({
  courses: p.courses.length,
  modules: p.courses.reduce((n, c) => n + c.modules.length, 0),
  lessons: p.courses.reduce((n, c) => n + c.modules.reduce((k, m) => k + m.lessons.length, 0), 0),
  quizQuestions: p.courses.reduce((n, c) => n + c.modules.reduce((k, m) => k + m.quiz.length, 0), 0),
  examQuestions: p.courses.reduce((n, c) => n + (c.exam?.questions.length ?? 0), 0),
  errors: p.issues.filter((i) => i.level === "error").length,
  warnings: p.issues.filter((i) => i.level === "warning").length,
});

/**
 * Saves a checked package. Courses, modules, lessons and questions are matched by their ids, so importing the
 * same package again updates what is there instead of creating copies, and students' progress is kept.
 * Imported courses are always saved unpublished.
 */
export async function commitPackage(p: ImportPackage, defaultPricePesewas: number, importId: string) {
  const result: { title: string; id: string; created: boolean }[] = [];
  for (const c of p.courses) {
    const existing = await db.course.findUnique({ where: { externalId: c.id } });
    let slug = c.slug;
    if (!existing) {
      for (let n = 2; await db.course.findUnique({ where: { slug } }); n++) slug = `${c.slug}-${n}`;
    }
    const data = {
      title: c.title, summary: c.summary, description: c.description, category: c.category, programme: c.programme, programmeOrder: c.programmeOrder,
      level: c.level, audience: c.audience, prerequisites: c.prerequisites, objectives: c.objectives, outcomes: c.outcomes, instructorName: c.instructor, durationLabel: c.duration,
      sequential: c.sequential, requireQuizzes: c.requireQuizzes, importId,
      ...(c.exam ? { examEnabled: true, examQuestions: c.exam.questionsPerAttempt, examMinutes: c.exam.minutes, examPassMark: c.exam.passMark, examAttempts: c.exam.attempts, examRetakeHours: c.exam.retakeHours, examSecurity: c.exam.security } : {}),
    };
    const course = existing
      ? await db.course.update({ where: { id: existing.id }, data })
      : await db.course.create({ data: { ...data, externalId: c.id, slug, position: c.programmeOrder, pricePesewas: c.pricePesewas ?? defaultPricePesewas, published: false } });
    for (const [mi, m] of c.modules.entries()) {
      const mod = await db.courseModule.upsert({
        where: { courseId_externalId: { courseId: course.id, externalId: m.id } },
        update: { title: m.title, summary: m.summary, position: mi, quizPassMark: m.passMark },
        create: { courseId: course.id, externalId: m.id, title: m.title, summary: m.summary, position: mi, quizPassMark: m.passMark },
      });
      for (const [li, l] of m.lessons.entries()) {
        await db.courseLesson.upsert({
          where: { moduleId_externalId: { moduleId: mod.id, externalId: l.id } },
          update: { title: l.title, body: l.content, position: li, minutes: l.minutes, ...(l.audioTranscript ? { audioTranscript: l.audioTranscript } : {}) },
          create: { moduleId: mod.id, externalId: l.id, title: l.title, body: l.content, position: li, minutes: l.minutes, freePreview: l.freePreview, audioTranscript: l.audioTranscript },
        });
      }
      for (const [qi, q] of m.quiz.entries()) await saveQuestion(course.id, mod.id, "QUIZ", q, qi);
    }
    for (const [qi, q] of (c.exam?.questions ?? []).entries()) await saveQuestion(course.id, null, "FINAL", q, qi);
    result.push({ title: c.title, id: course.id, created: !existing });
  }
  return result;
}

async function saveQuestion(courseId: string, moduleId: string | null, bank: "QUIZ" | "FINAL", q: ImportQuestion, position: number) {
  const externalId = `${bank === "FINAL" ? "exam" : moduleId}:${q.id}`.slice(0, 120);
  const data = { moduleId, bank, type: q.type, position, prompt: q.prompt, options: q.options, correct: q.correct, explanation: q.explanation, marks: q.marks, difficulty: q.difficulty };
  await db.question.upsert({ where: { courseId_externalId: { courseId, externalId } }, update: data, create: { ...data, courseId, externalId } });
}
