import { renderMarkdown } from "@/lib/content";

export function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/** A video with its transcript. Videos without a transcript are flagged in the SEO health check. */
export function VideoBlock({ url, title, transcript }: { url: string; title: string; transcript: string }) {
  const embed = youtubeEmbed(url);
  if (!embed) return <p><a href={url} rel="noopener" className="underline">Watch: {title}</a></p>;
  return (
    <section aria-label={title}>
      <iframe src={embed} title={title} className="aspect-video w-full rounded-xl" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
      {transcript && (
        <details className="mt-3 rounded-xl border border-line p-4">
          <summary className="cursor-pointer font-semibold">Read the transcript of {title}</summary>
          <div className="prose-tv mt-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(transcript) }} />
        </details>
      )}
    </section>
  );
}
