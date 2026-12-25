import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";

// The full history of a product, oldest version first, read from docs/CHANGELOG.md in its GitHub repository.
// The product writes that file itself on every release, so this page never needs editing by hand.
export const revalidate = 1800;

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const p = await db.product.findUnique({ where: { slug }, select: { name: true, slug: true, githubRepo: true, published: true } });
  if (!p || !p.published || !p.githubRepo) return null;
  return p;
}

async function changelog(repo: string): Promise<string | null> {
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${repo}/main/docs/CHANGELOG.md`, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const text = await res.text();
    return text.replace(/^# .*\n+/, "").trim(); // the page has its own heading
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) return {};
  return pageMetadata({
    title: `What's new in ${p.name}, every version`,
    description: `Every version of ${p.name} from the first to the newest, with the date and what changed.`,
    path: `/downloads/${p.slug}/whats-new`,
  });
}

export default async function WhatsNewPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const md = await changelog(p.githubRepo!);
  if (!md) notFound();
  const count = (md.match(/^## /gm) ?? []).length;
  return (
    <article className="shell py-12">
      <Breadcrumbs items={[
        { name: "Software Downloads", path: "/downloads" },
        { name: p.name, path: `/downloads/${p.slug}` },
        { name: "What's new", path: `/downloads/${p.slug}/whats-new` },
      ]} />
      <h1 className="mt-8 text-4xl md:text-5xl">What&apos;s new in {p.name}</h1>
      <p className="mt-4 text-xl text-muted">
        All {count} versions, from the oldest at the top to the newest at the bottom, so you can follow how {p.name} has grown.
        Each version is a heading: with a screen reader, press H to move from one version to the next.
      </p>
      <p className="mt-4">
        <a href="#newest" className="underline">Jump to the newest version</a> ·{" "}
        <Link href={`/downloads/${p.slug}`} className="underline">Download {p.name}</Link>
      </p>
      <div className="prose-tv mt-10 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(md) }} />
      <p id="newest" className="mt-10 font-semibold">
        That is the newest version. <Link href={`/downloads/${p.slug}`} className="underline">Download it here</Link>.
      </p>
    </article>
  );
}
