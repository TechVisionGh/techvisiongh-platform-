"use client";

import { useEffect, useRef } from "react";

/** Shown instead of the browser's blank "Application error". The usual cause is a page opened before a site update. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus(); }, []);
  return (
    <main id="main" className="shell py-20">
      <h1 ref={h} tabIndex={-1} className="text-4xl outline-none">This page needs to be reloaded</h1>
      <p className="mt-4 max-w-2xl text-lg">The website was probably updated while this page was open, so the last action did not go through and nothing from it was saved. Reload the page and try again.</p>
      <p className="mt-8 flex flex-wrap gap-4">
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload the page</button>
        <button type="button" className="btn btn-ghost" onClick={() => reset()}>Try again without reloading</button>
        <a href="/" className="underline self-center">Home page</a>
      </p>
    </main>
  );
}
