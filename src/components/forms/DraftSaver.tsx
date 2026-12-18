"use client";

import { useEffect, useState } from "react";

/**
 * Save-and-resume for a long form: text answers are kept in this browser only (never sent until
 * the form is submitted) and offered back on the next visit. Files cannot be saved this way.
 */
export function DraftSaver({ formId, storageKey }: { formId: string; storageKey: string }) {
  const [restorable, setRestorable] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let saved: Record<string, string> | null = null;
    try { saved = JSON.parse(localStorage.getItem(storageKey) ?? "null"); } catch { /* storage unavailable */ }
    if (saved && Object.values(saved).some((v) => v)) setRestorable(true);
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let t: ReturnType<typeof setTimeout>;
    const onInput = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const data: Record<string, string> = {};
        for (const el of Array.from(form.elements) as HTMLInputElement[]) {
          if (!el.name || el.type === "file" || el.type === "hidden" || el.name === "website_confirm") continue;
          data[el.name] = el.type === "checkbox" ? (el.checked ? "on" : "") : el.value;
        }
        try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch { /* storage unavailable */ }
      }, 600);
    };
    const onSubmit = () => { try { localStorage.removeItem(storageKey); } catch { /* storage unavailable */ } };
    form.addEventListener("input", onInput);
    form.addEventListener("submit", onSubmit);
    return () => { form.removeEventListener("input", onInput); form.removeEventListener("submit", onSubmit); };
  }, [formId, storageKey]);

  return (
    <>
    <p role="status" className="sr-only">{message}</p>
    {restorable && <div className="mb-6 rounded-xl border border-accent p-4">
      <p>You started this form earlier on this device.</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary min-h-10 py-1" onClick={() => {
          const form = document.getElementById(formId) as HTMLFormElement | null;
          let saved: Record<string, string> = {};
          try { saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}"); } catch { /* storage unavailable */ }
          if (form) for (const [k, v] of Object.entries(saved)) {
            const el = form.elements.namedItem(k) as HTMLInputElement | null;
            if (!el) continue;
            if (el.type === "checkbox") el.checked = v === "on"; else el.value = v;
          }
          setRestorable(false);
          setMessage("Your earlier answers have been restored. Attach any files again.");
        }}>Restore my answers</button>
        <button type="button" className="btn btn-ghost min-h-10 py-1" onClick={() => { try { localStorage.removeItem(storageKey); } catch {} setRestorable(false); setMessage("Earlier answers deleted."); }}>
          Start again
        </button>
      </div>
    </div>}
    </>
  );
}
