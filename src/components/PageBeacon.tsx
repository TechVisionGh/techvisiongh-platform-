"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useReportWebVitals } from "next/web-vitals";

/** Counts a page view (path and device class only). Respects Do Not Track and Global Privacy Control. */
function optedOut() {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === "1" || !!nav.globalPrivacyControl;
}

export function PageBeacon() {
  const pathname = usePathname();
  useReportWebVitals((metric) => {
    if (!["LCP", "INP", "CLS"].includes(metric.name) || optedOut()) return;
    const body = JSON.stringify({ name: metric.name, value: metric.value, path: window.location.pathname });
    navigator.sendBeacon?.("/api/vitals", new Blob([body], { type: "application/json" }));
  });
  useEffect(() => {
    if (optedOut()) return;
    const device = window.matchMedia("(max-width: 640px)").matches ? "mobile" : window.matchMedia("(max-width: 1024px)").matches ? "tablet" : "desktop";
    const body = JSON.stringify({ path: pathname, device });
    if (!navigator.sendBeacon?.("/api/pv", new Blob([body], { type: "application/json" }))) {
      fetch("/api/pv", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [pathname]);
  return null;
}
