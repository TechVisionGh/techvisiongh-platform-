import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { academyUser, courseOutline, enrollmentFor, flatLessons, lessonOpen } from "@/lib/academy/core";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AcademyNav } from "@/components/academy/AcademyNav";
import { AudioLesson } from "@/components/academy/AudioLesson";
import { ReadAloud } from "@/components/academy/ReadAloud";
import { TechVisionAssistant } from "@/components/academy/TechVisionAssistant";
import { assistantOn } from "@/lib/academy/assistant";
import { completeLessonAction } from "../../../actions";

type P = { params: Promise<{ slug: string; lessonId: string }> };

export async function generateMetadata({ params }: P) {
  const { slug, lessonId } = await params;
  const l = await db.courseLesson.findUnique({ where: { id: lessonId }, select: { title: true } });
  return pageMetadata({ title: l ? l.title : "Lesson", description: "Academy lesson.", path: `/academy/learn/${slug}`, noindex: true });
}

export default async function LessonPage({ params }: P) {
  const { slug, lessonId } = await params;
  const u = await academyUser();
  const o = await courseOutline(slug, !!u?.staff);
  if (!o) notFound();
  const enrolled = u && !u.staff ? await enrollmentFor(u.user.id, o.id) : null;
  const done = u && !u.staff ? new Set((await db.lessonProgress.findMany({ where: { userId: u.user.id }, select: { lessonId: true } })).map((d) => d.lessonId)) : new Set<string>();
  const gate = lessonOpen(o, lessonId, !!enrolled, done, !!u?.staff);
  if (gate.reason === "missing") notFound();
  const list = flatLessons(o);
  const i = list.findIndex((l) => l.id === lessonId);
  const meta = list[i];
  const prev = list[i - 1];
  const next = list[i + 1];
  const crumbs = [{ name: "Academy", path: "/academy" }, { name: o.title, path: enrolled || u?.staff ? `/academy/learn/${o.slug}` : `/academy/courses/${o.slug}` }, { name: meta.title, path: `/academy/learn/${o.slug}/${lessonId}` }];
  if (!gate.open) {
    return (
      <>
        <AcademyNav />
        <div className="shell max-w-3xl py-14">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-10 text-4xl">{meta.title}</h1>
          {gate.reason === "sequence" ? (
            <p className="mt-6 text-lg">This course goes in order. Finish the lessons before this one first. <Link href={`/academy/learn/${o.slug}`} className="underline">Back to the contents</Link></p>
          ) : (
            <p className="mt-6 text-lg">This lesson is part of {o.title}. <Link href={`/academy/courses/${o.slug}`} className="underline">Join the course to open it</Link>.</p>
          )}
        </div>
      </>
    );
  }
  const lesson = await db.courseLesson.findUniqueOrThrow({ where: { id: lessonId } });
  const isDone = done.has(lessonId);
  return (
    <>
      <AcademyNav />
      <article className="shell py-14">
        <Breadcrumbs items={crumbs} />
        <header className="mt-10 max-w-3xl">
          <p className="eyebrow">{meta.moduleTitle} · lesson {i + 1} of {list.length}</p>
          <h1 className="mt-5 text-4xl">{lesson.title}</h1>
          {gate.reason === "preview" && <p className="mt-4 border-2 border-warn p-3">This is a free preview lesson. <Link href={`/academy/courses/${o.slug}`} className="underline">Join the course</Link> to save your progress and open every lesson.</p>}
          <p className="mt-3 text-muted">Instructor: {o.instructorName || "Tech Vision GH"}{lesson.minutes > 0 ? ` · About ${lesson.minutes} ${lesson.minutes === 1 ? "minute" : "minutes"} to read` : ""}</p>
        </header>
        <section aria-labelledby="listen" className="mt-8 max-w-3xl">
          <h2 id="listen" className="text-2xl">Listen to this lesson</h2>
          <div className="mt-3"><ReadAloud targetId="lesson-text" /></div>
        </section>
        {lesson.audioFile && (
          <section aria-labelledby="audio" className="mt-8 max-w-3xl">
            <h2 id="audio" className="text-2xl">Recorded audio</h2>
            <div className="mt-3"><AudioLesson src={`/api/academy/audio/${lesson.id}`} title={lesson.title} /></div>
            {lesson.audioTranscript && <details className="mt-3"><summary className="cursor-pointer font-semibold">Audio transcript</summary><div className="prose-tv mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.audioTranscript) }} /></details>}
          </section>
        )}
        {lesson.videoUrl && (
          <section aria-labelledby="video" className="mt-8 max-w-3xl">
            <h2 id="video" className="text-2xl">Video</h2>
            <p className="mt-2"><a href={lesson.videoUrl} rel="noopener noreferrer" className="underline">Watch the video for this lesson<span className="sr-only"> (opens the video site)</span></a></p>
            {lesson.videoTranscript && <details className="mt-3"><summary className="cursor-pointer font-semibold">Video transcript</summary><div className="prose-tv mt-3" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.videoTranscript) }} /></details>}
          </section>
        )}
        <div id="lesson-text" className="prose-tv mt-8 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.body) }} />
        <nav aria-label="Lesson" className="mt-12 flex max-w-3xl flex-wrap items-center gap-4 border-t border-line pt-6">
          {enrolled ? (
            <form action={completeLessonAction}>
              <input type="hidden" name="course" value={o.slug} />
              <input type="hidden" name="lesson" value={lesson.id} />
              <input type="hidden" name="next" value={next?.id ?? ""} />
              <button className="btn btn-primary" type="submit">{isDone ? (next ? "Next lesson" : "Back to the contents") : next ? "Mark as done and go to the next lesson" : "Mark as done"}</button>
            </form>
          ) : next && u?.staff ? <Link href={`/academy/learn/${o.slug}/${next.id}`} className="btn btn-primary">Next lesson</Link> : null}
          {prev && <Link href={`/academy/learn/${o.slug}/${prev.id}`} className="underline">Previous: {prev.title}</Link>}
          <Link href={enrolled || u?.staff ? `/academy/learn/${o.slug}` : `/academy/courses/${o.slug}`} className="underline">Course contents</Link>
        </nav>
        {isDone && <p className="mt-4 text-muted">You have finished this lesson.</p>}
        {assistantOn() && (enrolled || u?.staff) && <TechVisionAssistant lessonId={lesson.id} lessonTitle={lesson.title} />}
      </article>
    </>
  );
}
