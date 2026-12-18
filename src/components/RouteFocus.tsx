"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * After an in-app page change, moves keyboard focus to the new page's main heading so screen reader
 * and keyboard users start at the top of the new content instead of where the old link was.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (window.location.hash) return;
    const h1 = document.querySelector<HTMLElement>("main h1");
    const target = h1 ?? document.getElementById("main");
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: false });
  }, [pathname]);
  return null;
}
