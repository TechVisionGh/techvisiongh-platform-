"use client";

import { useRef, useState } from "react";

type Turn = { role: "user" | "assistant"; text: string };

/** Light clean-up so answers read well with speech: no Markdown symbols read aloud. */
const tidy = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "").replace(/`([^`]+)`/g, "$1");

/** Asks questions about the lesson on the page. Focus moves to each new answer so it can be read straight away. */
export function TechVisionAssistant({ lessonId, lessonTitle }: { lessonId: string; lessonTitle: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const last = useRef<HTMLDivElement>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const question = (input.current?.value ?? "").trim();
    if (!question || busy) { if (!question) setError("Type your question first."); return; }
    setBusy(true); setError(""); setStatus("The assistant is thinking. This can take a few seconds.");
    try {
      const r = await fetch("/api/academy/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lessonId, question, history: turns }) });
      const j = (await r.json().catch(() => ({}))) as { answer?: string; error?: string; left?: number | null };
      if (!r.ok || !j.answer) { setError(j.error ?? "Something went wrong. Try again."); setStatus(""); return; }
      setTurns((t) => [...t, { role: "user", text: question }, { role: "assistant", text: j.answer! }]);
      if (input.current) input.current.value = "";
      setLeft(j.left ?? null);
      setStatus("Answer received.");
      setTimeout(() => last.current?.focus(), 50);
    } catch {
      setError("Connection lost. Check your internet and try again."); setStatus("");
    } finally { setBusy(false); }
  }

  const pairs = [];
  for (let i = 0; i < turns.length; i += 2) pairs.push([turns[i], turns[i + 1]] as const);
  return (
    <section aria-labelledby="ask-h" className="card mt-12 max-w-3xl p-6">
      <h2 id="ask-h" className="text-2xl">Tech Vision Assistant <span className="ml-2 align-middle text-sm font-normal border border-warn px-2 py-0.5">In progress</span></h2>
      <p className="mt-2 text-muted">Ask a question about this lesson, &ldquo;{lessonTitle}&rdquo;. The assistant is new and still being improved. Its answers are written by AI (Google Gemini) and can be wrong, so check important steps. Your questions are sent to Google to get an answer; Tech Vision GH does not save them.</p>
      {pairs.length > 0 && (
        <ol className="mt-6 grid gap-6" aria-label="Your questions and the assistant's answers">
          {pairs.map(([q, a], i) => (
            <li key={i} className="border-l-4 border-line pl-4">
              <h3 className="font-semibold">You asked: <span className="font-normal">{q.text}</span></h3>
              <div ref={i === pairs.length - 1 ? last : undefined} tabIndex={-1} className="mt-2 outline-none" aria-label={`Answer ${i + 1}`}>
                {tidy(a?.text ?? "").split(/\n{2,}/).map((p, k) => <p key={k} className="mt-2 whitespace-pre-line">{p}</p>)}
              </div>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={ask} className="mt-6 grid gap-3" noValidate>
        <div className="field">
          <label htmlFor="ask-q">{pairs.length ? "Ask a follow-up question" : "Your question"}</label>
          <span id="ask-h2" className="hint">For example: what does the Insert key do in NVDA? Press the Ask button when you are ready.</span>
          <textarea id="ask-q" ref={input} rows={3} maxLength={1500} className="input" aria-describedby={`ask-h2${error ? " ask-e" : ""}`} aria-invalid={error ? true : undefined} />
          {error && <span id="ask-e" className="error-text" role="alert">{error}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Waiting for an answer" : "Ask"}</button>
          {left !== null && <span className="text-sm text-muted">{left} questions left today</span>}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{status}</p>
      </form>
    </section>
  );
}
