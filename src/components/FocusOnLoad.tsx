"use client";

import { useEffect } from "react";

/** Moves focus to the element with this id after a search or filter, so screen reader users land on the results. */
export function FocusOnLoad({ id, when }: { id: string; when: boolean }) {
  useEffect(() => {
    if (!when) return;
    const el = document.getElementById(id);
    if (el) {
      el.setAttribute("tabindex", "-1");
      el.focus();
    }
  }, [id, when]);
  return null;
}
