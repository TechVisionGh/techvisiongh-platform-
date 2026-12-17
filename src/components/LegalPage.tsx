import { getLegal, LEGAL_TITLES, type LegalKey } from "@/lib/legal";
import { formatDate, renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "./Breadcrumbs";

export async function LegalPage({ k }: { k: LegalKey }) {
  const { body, updatedAt } = await getLegal(k);
  return (
    <article className="shell py-14">
      <Breadcrumbs items={[{ name: LEGAL_TITLES[k], path: `/${k}` }]} />
      <h1 className="mt-10 text-5xl md:text-6xl">{LEGAL_TITLES[k]}</h1>
      {updatedAt && <p className="mt-4 text-muted">Last updated {formatDate(updatedAt)}</p>}
      <div className="prose-tv mt-10 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
    </article>
  );
}
