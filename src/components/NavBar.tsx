"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

export type NavItem = { label: string; href: string; children?: { label: string; href: string; note?: string }[] };

function Disclosure({ item, current }: { item: NavItem; current: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus(); }
    };
    const onClick = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open]);

  return (
    <li
      ref={wrap}
      className="relative"
      onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false); }}
    >
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 items-center gap-1.5 px-2 font-medium ${current ? "underline decoration-2 underline-offset-8" : ""}`}
      >
        {item.label}
        <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className={open ? "rotate-180" : ""}><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <div id={id} hidden={!open} className="glass absolute left-0 top-full z-40 mt-2 w-[22rem] p-2 shadow-xl">
        <ul>
          <li>
            <Link href={item.href} className="block px-3 py-2.5 font-semibold no-underline hover:bg-raised" onClick={() => setOpen(false)}>
              {item.label}: overview
            </Link>
          </li>
          {item.children?.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="block px-3 py-2.5 no-underline hover:bg-raised" onClick={() => setOpen(false)}>
                <span className="block font-medium">{c.label}</span>
                {c.note && <span className="block text-sm text-muted">{c.note}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export function NavBar({ items, mode }: { items: NavItem[]; mode: "desktop" | "mobile" }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const links = (
    <>
      {items.map((it) =>
        it.children?.length ? (
          <Disclosure key={it.href} item={it} current={isCurrent(it.href)} />
        ) : (
          <li key={it.href}>
            <Link
              href={it.href}
              aria-current={isCurrent(it.href) ? "page" : undefined}
              className={`flex min-h-11 items-center px-2 font-medium no-underline hover:underline ${isCurrent(it.href) ? "underline decoration-2 underline-offset-8" : ""}`}
            >
              {it.label}
            </Link>
          </li>
        ),
      )}
    </>
  );

  if (mode === "desktop") {
    return (
      <nav aria-label="Main">
        <ul className="flex items-center justify-between gap-1 whitespace-nowrap py-1 text-[0.95rem]">{links}</ul>
      </nav>
    );
  }

  return (
    <>
      <div>
        <button
          ref={menuBtn}
          type="button"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen((o) => !o)}
          onKeyDown={(e) => { if (e.key === "Escape") setMenuOpen(false); }}
          className="btn btn-ghost min-h-11 px-3 py-2"
        >
          {menuOpen ? "Close menu" : "Menu"}
        </button>
      </div>
      <nav
        id={menuId}
        aria-label="Main"
        hidden={!menuOpen}
        className="absolute inset-x-0 top-full z-50 border-b border-line bg-surface xl:hidden"
        onKeyDown={(e) => { if (e.key === "Escape") { setMenuOpen(false); menuBtn.current?.focus(); } }}
      >
        <ul className="shell grid gap-1 py-4 text-lg">
          {items.map((it) => (
            <li key={it.href}>
              <Link href={it.href} aria-current={isCurrent(it.href) ? "page" : undefined} className="block py-2 font-medium no-underline">
                {it.label}
              </Link>
              {it.children && (
                <ul className="mb-2 ml-4 border-l border-line pl-4 text-base">
                  {it.children.map((c) => (
                    <li key={c.href}><Link href={c.href} className="block py-1.5 no-underline">{c.label}</Link></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
