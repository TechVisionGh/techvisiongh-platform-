import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { paylockDevDocs } from "@/lib/paylock/devdocs";

export const metadata = pageMetadata({
  title: "PayLock API and webhooks for developers",
  description: "PayLock developer documentation: API key, adding client websites and instalment plans, site status, payments, gateway keys, signed webhooks with Node.js and PHP examples.",
  path: "/paylock-developers",
});

/** Headings get ids so the dashboard can link to sections such as #webhooks. */
function withIds(html: string) {
  return html.replace(/<h([23])>([^<]+)<\/h\1>/g, (_, n, t) => `<h${n} id="${t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}">${t}</h${n}>`);
}

export default function DevDocsPage() {
  return (
    <article className="shell py-14">
      <Breadcrumbs items={[{ name: "PayLock guide", path: "/paylock-guide" }, { name: "Developers", path: "/paylock-developers" }]} />
      <h1 className="mt-10 text-4xl md:text-5xl">PayLock for developers</h1>
      <div className="prose-tv mt-10 text-lg [&_code]:break-all [&_pre]:overflow-visible [&_pre]:whitespace-pre-wrap [&_pre]:break-all [&_table]:w-full [&_table]:table-fixed [&_td]:break-words [&_td:first-child]:break-all [&_td]:align-top"
        dangerouslySetInnerHTML={{ __html: withIds(renderMarkdown(paylockDevDocs())) }} />
    </article>
  );
}
