"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { BrowserFrame, type Shot } from "./Shots";

export type TabItem = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  status: string;
  ownership: string;
  shot: Shot | null;
  address: string;
  href: string;
  websiteUrl: string;
  live: string[];
  logoUrl: string;
};

/**
 * Accessible tabs (WAI-ARIA tabs pattern, manual activation is not needed: arrows move and select).
 * Every panel is in the HTML; only the selected one is shown.
 */
export function ProductTabs({ items, label }: { items: TabItem[]; label: string }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (i: number) => {
    const n = (i + items.length) % items.length;
    setActive(n);
    tabs.current[n]?.focus();
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
      <div role="tablist" aria-label={label} aria-orientation="vertical" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map((it, i) => (
          <button
            key={it.id}
            ref={(el) => { tabs.current[i] = el; }}
            role="tab"
            id={`tab-${it.id}`}
            aria-selected={active === i}
            aria-controls={`panel-${it.id}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); move(i + 1); }
              if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); move(i - 1); }
              if (e.key === "Home") { e.preventDefault(); move(0); }
              if (e.key === "End") { e.preventDefault(); move(items.length - 1); }
            }}
            className={`flex min-h-14 shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
              active === i ? "border-[#9fb3ff] bg-white/10" : "border-white/10 hover:bg-white/5"
            }`}
          >
            {it.logoUrl ? <img src={it.logoUrl} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-md object-contain" /> : <span aria-hidden="true" className="h-8 w-8 shrink-0 rounded-md bg-white/10" />}
            <span>
              <span className="block font-semibold">{it.name}</span>
              <span className="muted block text-sm">{it.status}</span>
            </span>
          </button>
        ))}
      </div>
      {items.map((it, i) => (
        <div key={it.id} role="tabpanel" id={`panel-${it.id}`} aria-labelledby={`tab-${it.id}`} hidden={active !== i} tabIndex={0} className="grid gap-8 rounded-2xl outline-offset-4 xl:grid-cols-[1.25fr_1fr]">
          <div>
            {it.shot ? (
              <figure className="m-0">
                <BrowserFrame shot={it.shot} address={it.address} sizes="(min-width: 1280px) 45vw, 100vw" />
                {it.shot.caption && <figcaption className="muted mt-3 text-sm">{it.shot.caption}</figcaption>}
              </figure>
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center rounded-xl border border-white/10 p-8 text-center">
                <p className="muted">Screenshots for {it.name} are not published yet. Its page lists what it does and where to get it.</p>
              </div>
            )}
          </div>
          <div>
            <p className="muted text-sm uppercase tracking-wider">{it.ownership}</p>
            <h3 className="mt-2 text-3xl">{it.name}</h3>
            <p className="mt-2 text-lg text-[#cfd6e6]">{it.tagline}</p>
            <p className="muted mt-4">{it.description}</p>
            {it.live.length > 0 && (
              <>
                <h4 className="mt-6 font-sans text-sm font-semibold uppercase tracking-wider">Available today</h4>
                <ul className="mt-2 grid gap-1.5">
                  {it.live.slice(0, 5).map((c) => <li key={c} className="flex gap-2"><span aria-hidden="true" className="text-[#46d6ee]">✓</span>{c}</li>)}
                </ul>
              </>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={it.href} className="btn btn-primary">About {it.name}</Link>
              {it.websiteUrl && <a href={it.websiteUrl} rel="noopener" className="btn border-white/40 text-white hover:bg-white hover:text-[#0a1630]">Visit {it.name}<span className="sr-only"> (external website)</span></a>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
