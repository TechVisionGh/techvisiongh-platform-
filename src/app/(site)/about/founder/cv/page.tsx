import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/site";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PrintButton } from "@/components/PrintButton";

export async function generateMetadata() {
  const s = await getSettings();
  return pageMetadata({
    title: `CV: ${s.founder.name}`,
    description: `Curriculum vitae of ${s.founder.name}, founder of Tech Vision GH Digital Solution: technology work, teaching experience, education and certificates.`,
    path: "/about/founder/cv",
    type: "website",
  });
}

export default async function FounderCvPage() {
  const s = await getSettings();
  const f = s.founder;
  if (!f.show.cv || !f.cv.trim()) notFound();
  return (
    <article className="shell py-14">
      <div className="print:hidden">
        <Breadcrumbs items={[{ name: "About", path: "/about" }, { name: "Founder", path: "/about/founder" }, { name: "CV", path: "/about/founder/cv" }]} />
      </div>
      <header className="mt-10 max-w-3xl">
        <p className="eyebrow">Curriculum vitae</p>
        <h1 tabIndex={-1} className="mt-3 text-4xl">{f.name}</h1>
        <p className="mt-3 text-lg text-muted">
          {[f.knownAs && `Known as ${f.knownAs}`, "Founder, Tech Vision GH Digital Solution", "Accra, Ghana"].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-6"><PrintButton /></div>
      </header>
      <div className="prose-tv mt-10 max-w-3xl" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.cv) }} />
    </article>
  );
}
