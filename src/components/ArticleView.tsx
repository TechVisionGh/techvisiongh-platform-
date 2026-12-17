import type { Article } from "@prisma/client";
import { formatDate, renderMarkdown, stageLabel } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import { Breadcrumbs } from "./Breadcrumbs";
import { JsonLd } from "./JsonLd";

function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

export function ArticleView({ a, crumbs, path, preview }: { a: Article; crumbs: { name: string; path: string }[]; path: string; preview: boolean }) {
  const date = a.publishAt ?? a.createdAt;
  const video = a.videoUrl ? youtubeEmbed(a.videoUrl) : null;
  const isCourse = a.type === "COURSE";
  return (
    <article className="shell py-14">
      {preview && <p className="mb-6 border-2 border-warn p-3 font-semibold text-warn">Preview: this {isCourse ? "course" : "article"} is not published.</p>}
      <Breadcrumbs items={crumbs} />
      <header className="mt-10 max-w-4xl">
        <p className="eyebrow">{a.category || a.type.toLowerCase()}</p>
        <h1 className="mt-5 text-4xl md:text-6xl">{a.title}</h1>
        <p className="mt-6 text-xl text-muted">{a.excerpt}</p>
        <p className="mt-6 text-sm text-muted">
          {a.author} · <time dateTime={date.toISOString()}>{formatDate(date)}</time>
          {a.researchStage && <> · <span className="tag ml-1">{stageLabel[a.researchStage]}</span></>}
          {isCourse && <> · {a.isPaid ? a.priceLabel || "Paid course" : "Free"}</>}
        </p>
      </header>
      {a.coverImage && <img src={a.coverImage} alt={a.coverAlt} className="mt-10 w-full max-w-5xl border border-line" />}
      {video && (
        <section aria-labelledby="video-title" className="mt-12 max-w-4xl">
          <h2 id="video-title" className="text-2xl">Video</h2>
          <iframe src={video} title={`${a.title} video`} className="mt-4 aspect-video w-full" loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
          {a.transcript && (
            <details className="mt-4 border border-line p-4">
              <summary className="cursor-pointer font-semibold">Read the transcript</summary>
              <div className="prose-tv mt-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.transcript) }} />
            </details>
          )}
        </section>
      )}
      <div className="prose-tv mt-12 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body) }} />
      <JsonLd data={isCourse ? {
        "@context": "https://schema.org", "@type": "Course", name: a.title, description: a.excerpt,
        provider: { "@id": `${SITE_URL}/#organization` }, url: `${SITE_URL}${path}`,
      } : {
        "@context": "https://schema.org", "@type": a.type === "RESEARCH" ? "ScholarlyArticle" : "Article",
        headline: a.title, description: a.excerpt, datePublished: date.toISOString(), dateModified: a.updatedAt.toISOString(),
        author: { "@type": a.author === "Tech Vision GH" ? "Organization" : "Person", name: a.author },
        publisher: { "@id": `${SITE_URL}/#organization` }, mainEntityOfPage: `${SITE_URL}${path}`,
        ...(a.coverImage ? { image: a.coverImage } : {}),
      }} />
      {video && <JsonLd data={{ "@context": "https://schema.org", "@type": "VideoObject", name: a.title, description: a.excerpt, embedUrl: video, uploadDate: date.toISOString(), ...(a.coverImage ? { thumbnailUrl: a.coverImage } : {}) }} />}
    </article>
  );
}
