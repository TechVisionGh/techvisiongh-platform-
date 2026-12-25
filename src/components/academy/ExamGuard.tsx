"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Runs inside an attempt: saves answers as they change, shows the server's deadline, submits when time is up,
 * and (when Exam Guard is on) reports leaving the page, a second window or pasting. It never blocks a key,
 * never changes focus by itself and never treats screen reader or magnifier use as an incident.
 */
export function ExamGuard({ attemptId, formId, deadline, guard }: { attemptId: string; formId: string; deadline: string | null; guard: boolean }) {
  const [left, setLeft] = useState<number | null>(deadline ? new Date(deadline).getTime() - Date.now() : null);
  const [saved, setSaved] = useState("");
  const [notice, setNotice] = useState("");
  const [announce, setAnnounce] = useState("");
  const hiddenAt = useRef<number | null>(null);
  const said = useRef(new Set<number>());
  const submitted = useRef(false);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = async () => {
      const fd = new FormData(form);
      try {
        const r = await fetch(`/api/academy/attempts/${attemptId}/save`, { method: "POST", body: fd });
        setSaved(r.ok ? `Answers saved at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Could not save. Your answers are still on this page; keep going.");
      } catch { setSaved("Connection lost. Your answers are still on this page and will be sent when you submit."); }
    };
    const onChange = () => { if (timer) clearTimeout(timer); timer = setTimeout(save, 800); };
    form.addEventListener("change", onChange);
    form.addEventListener("submit", () => { submitted.current = true; });
    return () => { form.removeEventListener("change", onChange); if (timer) clearTimeout(timer); };
  }, [attemptId, formId]);

  useEffect(() => {
    if (!deadline) return;
    const end = new Date(deadline).getTime();
    const tick = setInterval(() => {
      const ms = end - Date.now();
      setLeft(ms);
      const min = Math.ceil(ms / 60000);
      for (const m of [10, 5, 1]) if (min === m && !said.current.has(m)) { said.current.add(m); setAnnounce(`${m} ${m === 1 ? "minute" : "minutes"} left.`); }
      if (ms <= 0 && !submitted.current) {
        submitted.current = true;
        clearInterval(tick);
        setAnnounce("Time is up. Your answers are being submitted.");
        (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit();
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [deadline, formId]);

  useEffect(() => {
    if (!guard) return;
    const report = async (type: string, durationMs = 0) => {
      try {
        const r = await fetch(`/api/academy/attempts/${attemptId}/incident`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, durationMs }) });
        const j = (await r.json()) as { level?: string; count?: number };
        if (j.level === "warning") setNotice("Exam Guard noted that you left the examination for a while. Please stay on this page until you submit.");
        else if (j.level === "final") setNotice("Exam Guard has noted this twice. One more, and your result will be checked by a person before a certificate is issued.");
        else if (j.level === "review") setNotice("Exam Guard has noted several events. You can finish and submit; your result will be checked by a person before a certificate is issued.");
      } catch { /* offline: nothing to report */ }
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") hiddenAt.current = Date.now();
      else if (hiddenAt.current) { const d = Date.now() - hiddenAt.current; hiddenAt.current = null; if (!submitted.current) report("hidden", d); }
    };
    const onPaste = () => { if (!submitted.current) report("paste"); };
    // A second open copy of this attempt is reported once.
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(`tvgh-exam-${attemptId}`);
      ch.onmessage = (e) => { if (e.data === "hello") { ch?.postMessage("here"); } else if (e.data === "here") report("second-window"); };
      ch.postMessage("hello");
    } catch { ch = null; }
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("paste", onPaste);
    return () => { document.removeEventListener("visibilitychange", onVis); document.removeEventListener("paste", onPaste); ch?.close(); };
  }, [attemptId, guard]);

  const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`; };
  return (
    <div className="sticky top-0 z-10 border-b border-line bg-paper py-3">
      {left !== null && <p className="text-lg font-semibold">Time left: <span className="font-mono">{fmt(left)}</span></p>}
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
      {saved && <p className="text-sm text-muted" aria-live="off">{saved}</p>}
      {notice && <p role="alert" className="mt-2 border-2 border-warn p-2">{notice}</p>}
    </div>
  );
}
