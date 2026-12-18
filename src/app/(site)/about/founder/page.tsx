import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { getSettings, SITE_URL } from "@/lib/site";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";

export async function generateMetadata() {
  const s = await getSettings();
  return pageMetadata({
    title: `${s.founder.name}, founder of Tech Vision GH`,
    description: `${s.founder.name}, also known as ${s.founder.alias}, founded Tech Vision GH. Software developer, accessibility innovator, entrepreneur, educator and keyboardist in Ghana.`,
    path: "/about/founder",
    type: "website",
  });
}

export default async function FounderPage() {
  const s = await getSettings();
  const f = s.founder;
  const projects = await db.project.findMany({ where: { published: true, confidential: false, ownership: "OWNED" }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, summary: true } });
  const research = await db.article.findMany({ where: { status: "PUBLISHED", type: "RESEARCH" }, select: { slug: true, title: true }, take: 6 });

  return (
    <article className="shell py-14">
      <Breadcrumbs items={[{ name: "About", path: "/about" }, { name: "Founder", path: "/about/founder" }]} />
      <header className="mt-10 grid gap-12 md:grid-cols-12 md:items-end">
        <div className="md:col-span-7">
          <p className="eyebrow">Founder profile</p>
          <h1 className="mt-5 text-4xl md:text-5xl">{f.name}</h1>
          <p className="mt-3 text-lg text-muted">Known as {[f.knownAs, f.alias].filter(Boolean).join(" and ")}</p>
          <p className="mt-8 text-xl md:text-2xl">{f.shortBio}</p>
        </div>
        <div className="md:col-span-4 md:col-start-9">
          {f.portraitUrl ? (
            <img src={f.portraitUrl} alt={f.portraitAlt} className="aspect-[4/5] w-full object-cover" />
          ) : (
            <div className="blueprint flex aspect-[4/5] items-end bg-surface p-6" aria-hidden="true"><span className="font-display text-8xl">OVB</span></div>
          )}
        </div>
      </header>

      <div className="mt-20 grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <section aria-labelledby="journey">
            <h2 id="journey" className="text-3xl">Technology journey</h2>
            {f.bio ? (
              <div className="prose-tv mt-6 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.bio) }} />
            ) : (
              <div className="prose-tv mt-6 text-lg">
                <p>
                  {f.name} builds technology that solves problems he and the people around him meet every day. As a blind developer, he
                  works with a screen reader, and that lived experience drives the accessibility work at Tech Vision GH: tools such as
                  Kasa Screen Reader and the Chat Media Access add-on for NVDA started as answers to real barriers.
                </p>
                <p>
                  Alongside accessibility, he founded and runs digital businesses, including Netwave Solution, Netwave Store and Netwave Gig
                  Connect, and builds software for schools, farms and logistics companies.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="work" className="mt-16">
            <h2 id="work" className="text-3xl">Software and businesses</h2>
            <ul className="mt-6 border-t border-line">
              {projects.map((p) => (
                <li key={p.slug} className="border-b border-line py-4">
                  <Link href={`/projects/${p.slug}`} className="font-display text-xl">{p.name}</Link>
                  <p className="text-muted">{p.summary}</p>
                </li>
              ))}
            </ul>
          </section>

          {f.show.education && f.education && (
            <section aria-labelledby="education" className="mt-16">
              <h2 id="education" className="text-3xl">Education</h2>
              <div className="prose-tv mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.education) }} />
            </section>
          )}

          {f.milestones.length > 0 && (
            <section aria-labelledby="milestones" className="mt-16">
              <h2 id="milestones" className="text-3xl">Professional journey</h2>
              <p className="mt-2 text-muted">Only dates that can be checked against published records are listed.</p>
              <ol className="mt-6 space-y-3 border-l-2 border-accent pl-6">
                {f.milestones.map((m) => <li key={m}>{m}</li>)}
              </ol>
            </section>
          )}

          {f.show.music && (
            <section aria-labelledby="music" className="mt-16">
              <h2 id="music" className="text-3xl">Music</h2>
              {f.music ? (
                <div className="prose-tv mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.music) }} />
              ) : (
                <p className="mt-6 text-lg">
                  {f.name} is a keyboardist. Music runs through Tech Vision GH's work, from Netwave Gig Connect for booking musicians to
                  research into accessible music production software.
                </p>
              )}
            </section>
          )}
        </div>

        <aside className="lg:col-span-4 lg:col-start-9" aria-label="Research and contact">
          <h2 className="font-sans text-lg font-semibold">Research interests</h2>
          <ul className="mt-3 space-y-2">
            {research.map((r) => <li key={r.slug}><Link href={`/accessibility-innovation/research/${r.slug}`}>{r.title}</Link></li>)}
          </ul>
          <h2 className="mt-10 font-sans text-lg font-semibold">Speaking and consultation</h2>
          <p className="mt-2 text-muted">Invitations to speak on accessible technology, digital entrepreneurship and software in Ghana are welcome.</p>
          <Link href="/contact" className="btn btn-ghost mt-4">Get in touch</Link>
          {f.show.cv && f.cv.trim() && <p className="mt-6"><Link href="/about/founder/cv" className="underline">Read {f.knownAs || f.name}&apos;s full CV</Link></p>}
          {f.show.cv && f.cvUrl && <p className="mt-3"><a href={f.cvUrl} className="underline">Download the CV as a PDF</a></p>}
        </aside>
      </div>

      {f.show.spirituality && f.publications && (
        <section aria-labelledby="ancient" className="mt-16 border-t-4 border-double border-line pt-12">
          <p className="eyebrow">Separate from Tech Vision GH's services</p>
          <h2 id="ancient" className="mt-4 text-3xl">{f.alias}: inspirational writing and personal development</h2>
          <div className="prose-tv mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.publications) }} />
        </section>
      )}

      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Person", "@id": `${SITE_URL}/about/founder#person`,
        name: f.name, alternateName: [f.knownAs, f.alias].filter(Boolean), jobTitle: "Founder",
        worksFor: { "@id": `${SITE_URL}/#organization` }, url: `${SITE_URL}/about/founder`,
        knowsAbout: ["Software development", "Accessibility", "Assistive technology", "Screen readers", "Digital entrepreneurship", "Music"],
        ...(f.portraitUrl ? { image: f.portraitUrl.startsWith("http") ? f.portraitUrl : `${SITE_URL}${f.portraitUrl}` } : {}),
      }} />
    </article>
  );
}
