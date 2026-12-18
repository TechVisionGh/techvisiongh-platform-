"use client";

import { useState } from "react";
import { srcSetFor, type Shot } from "./Shots";

/**
 * Keyboard-accessible screenshot gallery. Each screenshot has a text alternative and a visible caption;
 * thumbnails are buttons that say which picture they show. A live region announces the change.
 */
export function Gallery({ shots, label }: { shots: Shot[]; label: string }) {
  const [i, setI] = useState(0);
  const s = shots[i];
  return (
    <section aria-label={label}>
      <figure className="m-0">
        <a href={s.src} className="block" aria-label={`Open full-size screenshot ${i + 1} of ${shots.length}`}>
          <img src={s.src} srcSet={srcSetFor(s.src)} sizes="(min-width: 1024px) 60vw, 100vw" alt={s.alt} width={1280} height={800}
            className="w-full rounded-xl border border-line shadow-lg" loading="lazy" decoding="async" />
        </a>
        <figcaption className="mt-3 text-sm text-muted">{s.caption || s.alt}</figcaption>
      </figure>
      {shots.length > 1 && (
        <>
          <ul className="mt-4 flex flex-wrap gap-3" aria-label="Choose a screenshot">
            {shots.map((t, n) => (
              <li key={t.src}>
                <button type="button" onClick={() => setI(n)} aria-pressed={n === i}
                  className={`overflow-hidden rounded-lg border-2 ${n === i ? "border-accent" : "border-line"}`}>
                  <img src={t.src.replace(/\.webp$/, "-sm.webp")} alt={`Screenshot ${n + 1}: ${t.caption || t.alt}`} width={144} height={90} className="h-[90px] w-36 object-cover object-top" loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="sr-only">Showing screenshot {i + 1} of {shots.length}</p>
        </>
      )}
    </section>
  );
}
