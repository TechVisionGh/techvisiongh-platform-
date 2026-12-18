import Link from "next/link";
import { seoAudit } from "@/lib/admin/seo-check";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { isProduction } from "@/lib/seo";
import { submitAllToSearchEngines } from "../../actions";

export const metadata = { title: "SEO health" };

const RESULT: Record<string, string> = {
  ok: "Search engines were told about every page in the sitemap.",
  skipped: "Nothing was sent: this is not the production site.",
  failed: "The notice could not be sent. See the latest IndexNow entry under Integrations.",
};

export default async function SeoPage({ searchParams }: { searchParams: Promise<{ indexnow?: string }> }) {
  const session = await requireStaff();
  const { indexnow } = await searchParams;
  const [issues, lastPing] = await Promise.all([
    seoAudit(),
    db.integrationRun.findFirst({ where: { name: "IndexNow" }, orderBy: { createdAt: "desc" } }),
  ]);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">SEO health</h1>
      <p className="mt-2 text-muted">Checked live against published content each time this page opens: search titles and descriptions, duplicate titles, images without text alternatives, videos without transcripts and broken internal links.</p>
      <section aria-labelledby="engines" className="mt-8 border border-line p-6">
        <h2 id="engines" className="text-2xl">Search engines</h2>
        {indexnow && RESULT[indexnow] && <p role="status" className="mt-3 font-semibold">{RESULT[indexnow]}</p>}
        <p className="mt-2">Each time you publish, change or remove a page, the site tells Bing, Yandex, Seznam, Naver and other IndexNow search engines straight away{isProduction() ? "" : " (on the production site only)"}. Google reads the sitemap instead: it is listed in robots.txt and submitted in Google Search Console.</p>
        <p className="mt-2 text-sm text-muted">Last notice: {lastPing ? `${lastPing.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC, ${lastPing.ok ? "accepted" : "not accepted"} (${lastPing.message})` : "none yet"}.</p>
        {session.user.role === "ADMIN" && (
          <form action={submitAllToSearchEngines} className="mt-4"><button className="btn btn-ghost">Tell search engines about all pages now</button></form>
        )}
      </section>
      <p className="mt-8 text-lg"><strong>{errors.length}</strong> problems and <strong>{warnings.length}</strong> suggestions.</p>
      {[["Problems", errors], ["Suggestions", warnings]].map(([title, list]) => (
        (list as typeof issues).length > 0 && (
          <section key={title as string} aria-labelledby={`s-${title}`} className="mt-10">
            <h2 id={`s-${title}`} className="text-2xl">{title as string}</h2>
            <table className="table mt-3">
              <caption className="sr-only">{title as string}</caption>
              <thead><tr><th scope="col">Page</th><th scope="col">Issue</th><th scope="col">Suggestion</th></tr></thead>
              <tbody>
                {(list as typeof issues).map((i, n) => (
                  <tr key={n}><td><Link href={i.href} className="underline">{i.where}</Link></td><td>{i.problem}</td><td>{i.suggestion}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      ))}
      {issues.length === 0 && <p className="mt-6 border-2 border-ok p-4">No issues found.</p>}
    </div>
  );
}
