import Link from "next/link";
import type { Testimonial } from "@prisma/client";

/** Verified, published testimonials only. Renders nothing when there are none, so the page never shows an empty promise. */
export function Testimonials({ items, title = "What clients say", id = "testimonials-title", invite = true }: {
  items: Pick<Testimonial, "id" | "name" | "role" | "quote">[];
  title?: string;
  id?: string;
  invite?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="py-16 md:py-20">
      <div className="shell">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">In their words</p>
        <h2 id={id} className="mt-3 text-3xl md:text-4xl">{title}</h2>
        <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <li key={t.id} className="card flex flex-col p-7">
              <figure className="m-0 flex h-full flex-col">
                <span aria-hidden="true" className="font-display text-5xl leading-none text-accent">&ldquo;</span>
                <blockquote className="m-0 mt-2 flex-1 text-lg">{t.quote}</blockquote>
                <figcaption className="mt-6 border-t border-line pt-4">
                  <span className="block font-semibold">{t.name}</span>
                  {t.role && <span className="block text-sm text-muted">{t.role}</span>}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
        {invite && <p className="mt-8"><Link href="/share-your-experience" className="underline">Worked with us? Share your experience</Link></p>}
      </div>
    </section>
  );
}
