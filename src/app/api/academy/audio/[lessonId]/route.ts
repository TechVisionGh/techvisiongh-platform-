import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { db } from "@/lib/db";
import { academyUser, courseOutline, enrollmentFor, lessonOpen } from "@/lib/academy/core";
import { audioPath, audioSize } from "@/lib/academy/audio";

/** Streams a lesson's audio to someone allowed to open the lesson, with byte ranges so players can seek. */
export async function GET(req: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const lesson = await db.courseLesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: { select: { slug: true } } } } } });
  if (!lesson?.audioFile) return new Response("Not found", { status: 404 });
  const u = await academyUser();
  const o = await courseOutline(lesson.module.course.slug, !!u?.staff);
  if (!o) return new Response("Not found", { status: 404 });
  const enrolled = !!(u && !u.staff && (await enrollmentFor(u.user.id, o.id)));
  const done = u && !u.staff ? new Set((await db.lessonProgress.findMany({ where: { userId: u.user.id }, select: { lessonId: true } })).map((d) => d.lessonId)) : new Set<string>();
  if (!lessonOpen(o, lessonId, enrolled, done, !!u?.staff).open) return new Response("Not found", { status: 404 });

  const p = audioPath(lesson.audioFile);
  const size = await audioSize(lesson.audioFile);
  if (!p || !size) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": lesson.audioMime || "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename="lesson-audio.${lesson.audioFile.split(".").pop()}"`,
  };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    if (!m[1]) end = size - 1;
    start = Math.max(0, start); end = Math.min(size - 1, end);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const stream = Readable.toWeb(createReadStream(p, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const stream = Readable.toWeb(createReadStream(p)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
