import Link from "next/link";
import { db } from "@/lib/db";
import { NavBar, type NavItem } from "./NavBar";
import { Preferences } from "./Preferences";

export async function SiteHeader() {
  const businesses = await db.business
    .findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, tagline: true } })
    .catch(() => []);

  const items: NavItem[] = [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    {
      label: "Our Ecosystem",
      href: "/ecosystem",
      children: [
        ...businesses.map((b) => ({ label: b.name, href: `/ecosystem/${b.slug}`, note: b.tagline })),
        { label: "Product directory", href: "/apps", note: "Every product, grouped by what you need" },
      ],
    },
    { label: "Projects", href: "/projects" },
    { label: "Services", href: "/services" },
    { label: "Accessibility and Innovation", href: "/accessibility-innovation" },
    { label: "Software Downloads", href: "/downloads" },
    { label: "Academy", href: "/academy" },
    { label: "Learning and Resources", href: "/learn" },
    { label: "Contact", href: "/contact" },
  ];

  return (
    <header className="relative z-40 print:hidden border-b border-white/10 bg-[#0a1630] text-[#eef1f8]" data-theme="dark">
      <div className="shell flex min-h-[4.5rem] flex-wrap items-center justify-between gap-x-4">
        <Link href="/" className="flex items-center gap-3 py-3 no-underline">
          <img src="/brand/mark.svg" alt="" width={36} height={36} />
          <span className="leading-tight">
            <span className="block font-display text-lg font-semibold">Tech Vision GH</span>
            <span className="hidden font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted sm:block">Digital Solution</span>
          </span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2 xl:order-2">
          <Link href="/search" className="flex min-h-11 items-center gap-2 px-2 font-medium no-underline hover:underline">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="sr-only sm:not-sr-only">Search</span>
          </Link>
          <Preferences />
          <Link href="/start-a-project" className="btn btn-primary hidden min-h-11 px-4 py-2 md:inline-flex">Start a project</Link>
          <div className="xl:hidden"><NavBar items={items} mode="mobile" /></div>
        </div>
        <div className="hidden w-full border-t border-white/10 xl:order-3 xl:block"><NavBar items={items} mode="desktop" /></div>
      </div>
    </header>
  );
}
