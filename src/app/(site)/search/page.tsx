import Link from "next/link";
import { siteSearch } from "@/lib/search";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FocusOnLoad } from "@/components/FocusOnLoad";

export const metadata = { ...pageMetadata({ title: "Search", description: "Search Tech Vision GH software, projects, services, guides, research and release notes.", path: "/search", noindex: true }) };

const SUGGESTIONS = ["Kasa", "WhatsApp", "screen reader", "school", "Mobile Money", "Android", "accessibility"];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const groups = q ? await siteSearch(q) : [];
  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  return (
    <div className="shell py-12">
      <Breadcrumbs items={[{ name: "Search", path: "/search" }]} />
      <h1 className="mt-8 text-4xl md:text-5xl">Search</h1>
      <form role="search" method="get" className="mt-6 flex max-w-2xl flex-wrap items-end gap-3">
        <div className="field min-w-0 flex-1">
          <label htmlFor="q">Search the website</label>
          <span id="q-hint" className="hint">Software, projects, services, guides, research and release notes.</span>
          <input id="q" name="q" type="search" defaultValue={q} className="input" aria-describedby="q-hint" autoComplete="off" />
        </div>
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      {q && (
        <>
          <h2 id="results-summary" className="mt-10 text-2xl">
            {total ? `${total} ${total === 1 ? "result" : "results"} for “${q}”` : `No results for “${q}”`}
          </h2>
          <FocusOnLoad id="results-summary" when />
          {total > 0 && (
            <nav aria-label="Result groups" className="mt-3">
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {groups.map((g) => <li key={g.key}><a href={`#g-${g.key}`} className="underline">{g.label} ({g.hits.length})</a></li>)}
              </ul>
            </nav>
          )}
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`g-${g.key}`} className="mt-10">
              <h3 id={`g-${g.key}`} className="text-xl">{g.label}</h3>
              <ul className="mt-3 border-t border-line">
                {g.hits.map((h) => (
                  <li key={h.href} className="border-b border-line py-4">
                    <Link href={h.href} className="text-lg font-semibold">{h.title}</Link>
                    {h.meta && <span className="ml-2 text-sm text-muted">{h.meta}</span>}
                    <p className="mt-1 text-muted">{h.summary}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {total === 0 && (
            <div className="mt-4 max-w-2xl">
              <p>Check the spelling, try a shorter word, or try one of these:</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => <li key={s}><Link href={`/search?q=${encodeURIComponent(s)}`} className="tag !text-ink">{s}</Link></li>)}
              </ul>
              <p className="mt-6">Or browse <Link href="/apps" className="underline">all products</Link>, <Link href="/projects" className="underline">projects</Link> and <Link href="/services" className="underline">services</Link>.</p>
            </div>
          )}
        </>
      )}
      {!q && (
        <div className="mt-8">
          <p className="text-muted">Popular searches:</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => <li key={s}><Link href={`/search?q=${encodeURIComponent(s)}`} className="tag !text-ink">{s}</Link></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
