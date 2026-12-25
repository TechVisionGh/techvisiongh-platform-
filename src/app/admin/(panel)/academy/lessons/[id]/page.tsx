import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { AUDIO_MAX_MB } from "@/lib/academy/audio";
import { ActionForm, Check, ConfirmButton, Input, TextArea } from "@/components/admin/ui";
import { deleteLessonAction, saveLessonAction } from "../../../../academy-actions";

export const metadata = { title: "Edit lesson" };

export default async function LessonEdit({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const { id } = await params;
  const l = await db.courseLesson.findUnique({ where: { id }, include: { module: { include: { course: { select: { id: true, title: true, slug: true } } } } } });
  if (!l) notFound();
  return (
    <div className="max-w-4xl">
      <p><Link href={`/admin/academy/courses/${l.module.course.id}`} className="underline">{l.module.course.title}</Link> › {l.module.title}</p>
      <h1 className="mt-4 text-4xl">{l.title}</h1>
      <p className="mt-2"><Link href={`/academy/learn/${l.module.course.slug}/${l.id}`} className="underline">Preview this lesson</Link></p>
      {l.aiBody && <p className="mt-4 border-2 border-warn p-3">A fuller version of this lesson, written by AI, is waiting on the <Link href="/admin/academy/review" className="underline">Review AI-written content</Link> page. Saving this form keeps your text and discards that version.</p>}
      {l.aiDraft && <p className="mt-4 border-2 border-warn p-3">This lesson was written by AI and is hidden from students. Saving this form with &ldquo;Show this lesson to students&rdquo; ticked approves it.</p>}
      <div className="mt-8">
        <ActionForm action={saveLessonAction} submit="Save lesson" labels={{ title: "Title", audio: "Audio", videoUrl: "Video" }}>
          <input type="hidden" name="id" value={l.id} />
          <Input f={{ name: "title", label: "Title", defaultValue: l.title }} />
          <TextArea f={{ name: "body", label: "Lesson text (Markdown)", hint: "Use ## for headings, 1. for steps and - for lists. This is what screen reader users read, so put everything important here.", defaultValue: l.body }} rows={22} />
          <div className="grid gap-5 md:grid-cols-2">
            <Input f={{ name: "minutes", label: "Minutes to complete", defaultValue: String(l.minutes), inputMode: "numeric" }} />
            <Input f={{ name: "position", label: "Position in the module", defaultValue: String(l.position), inputMode: "numeric" }} />
          </div>
          <fieldset className="grid gap-3 border border-line p-4">
            <legend className="px-1 font-semibold">Audio</legend>
            <p>{l.audioFile ? `This lesson has audio (${(l.audioBytes / 1024 / 1024).toFixed(1)} MB).` : "No audio yet."}</p>
            <div className="field">
              <label htmlFor="f-audio">{l.audioFile ? "Replace the audio" : "Add audio"} (MP3, M4A or OGG, up to {AUDIO_MAX_MB} MB)</label>
              <input id="f-audio" name="audio" type="file" accept="audio/mpeg,audio/mp4,audio/ogg,.mp3,.m4a,.ogg" className="input" />
            </div>
            {l.audioFile && <Check name="removeAudio" label="Remove the audio" />}
            <TextArea f={{ name: "audioTranscript", label: "Audio transcript (needed for deaf-blind and braille users)", defaultValue: l.audioTranscript }} rows={5} />
          </fieldset>
          <fieldset className="grid gap-3 border border-line p-4">
            <legend className="px-1 font-semibold">Video (optional)</legend>
            <Input f={{ name: "videoUrl", label: "Video address (https://)", defaultValue: l.videoUrl }} />
            <TextArea f={{ name: "videoTranscript", label: "Video transcript", defaultValue: l.videoTranscript }} rows={4} />
          </fieldset>
          <Check name="published" label="Show this lesson to students" defaultChecked={l.published} />
          <Check name="freePreview" label="Free preview (anyone can open it without enrolling)" defaultChecked={l.freePreview} />
        </ActionForm>
      </div>
      {me.user.role === "ADMIN" && (
        <form action={deleteLessonAction.bind(null, l.id)} className="mt-12 border-t border-line pt-6"><ConfirmButton label="Delete this lesson" className="text-danger underline" confirmText={`Delete "${l.title}"? Student progress on it is lost.`} /></form>
      )}
    </div>
  );
}
