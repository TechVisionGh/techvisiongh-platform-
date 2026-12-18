import Link from "next/link";
import type { Prisma, ProjectCategory, ProjectStatus, Ownership } from "@prisma/client";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { categoryLabel, list, ownershipLabel, statusLabel } from "@/lib/content";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageIntro } from "@/components/Section";
import { StatusTag } from "@/components/Status";
import { FocusOnLoad } from "@/components/FocusOnLoad";

export const metadata = pageMetadata({
  title: "Projects and case studies",
  description: "Software, websites, Android apps, marketplaces and assistive technology built by Tech Vision GH, with status and technology for each project.",
  path: "/projects",
});

type Search = Promise<{ q?: string; category?: string; status?: string; ownership?: string; sort?: string }>;

export default async function ProjectsPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const category = sp.category && sp.category in categoryLabel ? (sp.category as ProjectCategory) : undefined;
  const status = sp.status && sp.status in statusLabel ? (sp.status as ProjectStatus) : undefined;
  const ownership = sp.ownership && sp.ownership in ownershipLabel ? (sp.ownership as Ownership) : undefined;
  const sort = sp.sort === "name" ? "name" : sp.sort === "newest" ? "newest" : "featured";

  const where: Prisma.ProjectWhereInput = {
    published: true,
    confidential: false,
    ...(category ? { category } : {}),
    ...(status ? { status } : {}),
    ...(ownership ? { ownership } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { summary: { contains: q } }, { industry: { contains: q } }] } : {}),
  };
  const orderBy: Prisma.ProjectOrderByWithRelationInput[] =
    sort === "name" ? [{ name: "asc" }] : sort === "newest" ? [{ launchDate: "desc" }, { createdAt: "desc" }] : [{ featured: "desc" }, { sortOrder: "asc" }];
  const projects = await db.project.findMany({ where, orderBy });
  const filtered = !!(q || category || status || ownership);

  return (
    <div className="shell py-14">
      <Breadcrumbs items={[{ name: "Projects", path: "/projects" }]} />
      <div className="mt-10">
        <PageIntro eyebrow="Portfolio" title="Projects and case studies">
          Products we own are marked as Tech Vision GH products. Software we built for clients is marked as a client project, and the client owns it.
        </PageIntro>
      </div>

      <form method="get" role="search" aria-label="Filter projects" className="mt-14 grid gap-4 border-y border-line py-6 md:grid-cols-6 md:items-end">
        <div className="field md:col-span-2">
          <label htmlFor="q">Search projects</label>
          <input id="q" name="q" type="search" defaultValue={q} className="input" />
        </div>
        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" name="category" defaultValue={category ?? ""} className="input">
            <option value="">All categories</option>
            {Object.entries(categoryLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status ?? ""} className="input">
            <option value="">Any status</option>
            {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ownership">Type</label>
          <select id="ownership" name="ownership" defaultValue={ownership ?? ""} className="input">
            <option value="">All</option>
            {Object.entries(ownershipLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" name="sort" defaultValue={sort} className="input">
            <option value="featured">Featured first</option>
            <option value="newest">Newest</option>
            <option value="name">Name A to Z</option>
          </select>
        </div>
        <div className="flex gap-4 md:col-span-6">
          <button type="submit" className="btn btn-primary">Show projects</button>
          {filtered && <Link href="/projects" className="btn-quiet">Clear filters</Link>}
        </div>
      </form>

      <h2 className="sr-only">Results</h2>
      <p id="results-count" className="mt-8 text-muted">{projects.length} {projects.length === 1 ? "project" : "projects"}{filtered ? " match your filters" : ""}.</p>
      <FocusOnLoad id="results-count" when={filtered} />

      <ul className="mt-6 grid gap-px border border-line bg-line md:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => (
          <li key={p.id} className="flex flex-col bg-paper p-7">
            <div className="flex flex-wrap gap-2"><StatusTag status={p.status} /><span className="tag">{ownershipLabel[p.ownership]}</span></div>
            <h3 className="mt-5 text-2xl"><Link href={`/projects/${p.slug}`} className="no-underline hover:underline">{p.name}</Link></h3>
            <p className="mt-1 text-sm text-muted">{categoryLabel[p.category]}{p.clientName ? ` · Client: ${p.clientName}` : ""}</p>
            <p className="mt-4">{p.summary}</p>
            <p className="mt-auto pt-6 font-mono text-xs text-muted">{list(p.technologies).slice(0, 4).join(" · ")}</p>
          </li>
        ))}
      </ul>
      {projects.length === 0 && <p className="mt-6">No published projects match. Try clearing a filter.</p>}
    </div>
  );
}
