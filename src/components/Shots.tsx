export type Shot = { src: string; alt: string; caption?: string };

/** Responsive sources for screenshots stored as name.webp with a name-sm.webp companion. */
export function srcSetFor(src: string) {
  if (!src.startsWith("/screens/") || !src.endsWith(".webp")) return undefined;
  return `${src.replace(/\.webp$/, "-sm.webp")} 720w, ${src} 1280w`;
}

/** A real screenshot inside a neutral browser frame. The address shown is the product's real address. */
export function BrowserFrame({ shot, address, priority, sizes = "(min-width: 1024px) 50vw, 100vw", className = "" }: {
  shot: Shot; address: string; priority?: boolean; sizes?: string; className?: string;
}) {
  return (
    <div className={`frame ${className}`}>
      <div className="frame-bar" aria-hidden="true"><i /><i /><i /><span>{address}</span></div>
      <img
        src={shot.src}
        srcSet={srcSetFor(shot.src)}
        sizes={sizes}
        alt={shot.alt}
        width={1280}
        height={800}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    </div>
  );
}

export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
