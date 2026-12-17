import Link from "next/link";
import { seoAudit } from "@/lib/admin/seo-check";

export const metadata = { title: "SEO health" };

export default async function SeoPage() {
  const issues = await seoAudit();
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  return (
    <div className="max-w-5xl">
      <h1 className="text-4xl">SEO health</h1>
      <p className="mt-2 text-muted">Checked live against published content each time this page opens: search titles and descriptions, duplicate titles, images without text alternatives, videos without transcripts and broken internal links.</p>
      <p className="mt-4 text-lg"><strong>{errors.length}</strong> problems and <strong>{warnings.length}</strong> suggestions.</p>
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
