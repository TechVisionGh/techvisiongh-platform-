"use client";

import { useEffect, useRef, useState } from "react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

/**
 * Reads the lesson text aloud with a voice built into the student's device (the browser's speech synthesis).
 * Nothing is sent anywhere. The paragraph being read is outlined for low vision readers.
 */
export function ReadAloud({ targetId }: { targetId: string }) {
  const [supported, setSupported] = useState(false);
  const [checked, setChecked] = useState(false);
  const [state, setState] = useState<"stopped" | "playing" | "paused">("stopped");
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState("");
  const [status, setStatus] = useState("");
  const idx = useRef(0);
  const parts = useRef<HTMLElement[]>([]);
  const run = useRef(0);

  useEffect(() => {
    setChecked(true);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setSupported(true);
    const load = () => {
      const all = window.speechSynthesis.getVoices();
      const en = all.filter((v) => v.lang.toLowerCase().startsWith("en"));
      const list = en.length ? en : all;
      setVoices(list);
      setVoice((cur) => {
        if (cur && list.some((v) => v.voiceURI === cur)) return cur;
        try { const saved = localStorage.getItem("tvgh-voice"); if (saved && list.some((v) => v.voiceURI === saved)) return saved; } catch { /* storage off */ }
        return (list.find((v) => /en-GB|en-NG|en-GH|en-ZA/i.test(v.lang)) ?? list.find((v) => v.default) ?? list[0])?.voiceURI ?? "";
      });
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    try { const r = Number(localStorage.getItem("tvgh-rate")); if (SPEEDS.includes(r)) setRate(r); } catch { /* storage off */ }
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", load); window.speechSynthesis.cancel(); clearMark(); };
  }, []);

  function clearMark() { parts.current.forEach((p) => p.classList.remove("reading-now")); }

  function speakFrom(i: number, myRun: number, r = rate, vURI = voice) {
    const list = parts.current;
    if (i >= list.length || myRun !== run.current) { if (myRun === run.current) { setState("stopped"); setStatus("Finished reading the lesson."); clearMark(); idx.current = 0; } return; }
    idx.current = i;
    clearMark();
    list[i].classList.add("reading-now");
    list[i].scrollIntoView({ block: "center", behavior: "smooth" });
    const u = new SpeechSynthesisUtterance(list[i].innerText);
    u.rate = r;
    const v = window.speechSynthesis.getVoices().find((x) => x.voiceURI === vURI);
    if (v) { u.voice = v; u.lang = v.lang; }
    u.onend = () => speakFrom(i + 1, myRun, r, vURI);
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") { setState("stopped"); setStatus("The voice stopped. Press Read aloud to try again."); } };
    window.speechSynthesis.speak(u);
  }

  function collect() {
    const root = document.getElementById(targetId);
    parts.current = root ? Array.from(root.querySelectorAll<HTMLElement>("h2, h3, h4, p, li, td, th, blockquote")).filter((el) => el.innerText.trim() && !el.querySelector("p, li")) : [];
  }

  function play() {
    window.speechSynthesis.cancel();
    collect();
    if (!parts.current.length) { setStatus("There is no text to read."); return; }
    run.current++;
    setState("playing"); setStatus("Reading the lesson aloud.");
    speakFrom(idx.current, run.current);
  }
  function pause() { window.speechSynthesis.pause(); setState("paused"); setStatus("Paused."); }
  function resume() { window.speechSynthesis.resume(); setState("playing"); setStatus("Reading."); }
  function stop() { run.current++; window.speechSynthesis.cancel(); idx.current = 0; clearMark(); setState("stopped"); setStatus("Stopped."); }
  function restartWith(r: number, v: string) {
    if (state === "stopped") return;
    run.current++;
    window.speechSynthesis.cancel();
    setState("playing");
    speakFrom(idx.current, run.current, r, v);
  }

  if (!supported) return checked ? <p className="text-muted">This browser has no built-in reading voice. Try Chrome, Edge or Safari, or use your screen reader.</p> : null;
  return (
    <div className="card p-4">
      <p className="text-muted">Have the lesson read to you by a voice on your device. If you use a screen reader, you may prefer to pause it while this reads.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {state === "playing" ? <button type="button" className="btn btn-primary" onClick={pause}>Pause</button>
          : state === "paused" ? <button type="button" className="btn btn-primary" onClick={resume}>Resume</button>
          : <button type="button" className="btn btn-primary" onClick={play}>Read aloud</button>}
        {state !== "stopped" && <button type="button" className="btn btn-ghost" onClick={stop}>Stop</button>}
        {state !== "stopped" && <button type="button" className="btn btn-ghost" onClick={() => { idx.current = Math.max(0, idx.current - 1); restartWith(rate, voice); }}>Back one paragraph</button>}
        {state !== "stopped" && <button type="button" className="btn btn-ghost" onClick={() => { idx.current = Math.min(parts.current.length - 1, idx.current + 1); restartWith(rate, voice); }}>Skip paragraph</button>}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-6">
        <div role="group" aria-label="Reading speed" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted" aria-hidden="true">Speed</span>
          {SPEEDS.map((s) => (
            <button key={s} type="button" aria-pressed={rate === s} onClick={() => { setRate(s); try { localStorage.setItem("tvgh-rate", String(s)); } catch { /* storage off */ } restartWith(s, voice); }}
              className={`min-h-11 border px-3 ${rate === s ? "border-ink bg-ink text-paper" : "border-line"}`}>
              {s === 1 ? "Normal" : `${s}×`}<span className="sr-only"> speed</span>
            </button>
          ))}
        </div>
        {voices.length > 1 && (
          <div className="field">
            <label htmlFor="ra-voice">Voice</label>
            <select id="ra-voice" className="input" value={voice} onChange={(e) => { setVoice(e.target.value); try { localStorage.setItem("tvgh-voice", e.target.value); } catch { /* storage off */ } restartWith(rate, e.target.value); }}>
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
            </select>
          </div>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{status}</p>
    </div>
  );
}
