import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { paylockGuide } from "@/lib/paylock/guide";
import { signupFee } from "@/lib/paylock/signup";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "PayLock guide for companies",
  description: "How companies use Tech Vision GH PayLock: instalment plans for websites, automatic reminders, pausing late websites, your own Bridge or Paystack account, and the API.",
  path: "/paylock-guide",
});

export default async function PaylockGuidePage() {
  const fee = await signupFee();
  return (
    <article className="shell py-14">
      <Breadcrumbs items={[{ name: "PayLock guide", path: "/paylock-guide" }]} />
      <h1 className="mt-10 text-4xl md:text-5xl">PayLock guide for companies</h1>
      <p className="mt-6 flex flex-wrap gap-4"><a href="/paylock-apply" className="btn btn-primary">Apply for PayLock</a><a href="/paylock-developers" className="btn btn-ghost">Developer documentation</a></p>
      <div className="prose-tv mt-10 text-lg [&_code]:break-all [&_pre]:overflow-visible [&_pre]:whitespace-pre-wrap [&_pre]:break-all [&_table]:w-full [&_table]:table-fixed [&_td]:break-words [&_td:first-child]:break-all [&_td]:align-top" dangerouslySetInnerHTML={{ __html: renderMarkdown(paylockGuide(fee)) }} />
    </article>
  );
}
