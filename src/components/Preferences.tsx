"use client";

import { useEffect, useId, useRef, useState } from "react";

type Prefs = { theme: "system" | "light" | "dark"; contrast: "" | "more"; motion: "" | "reduce"; text: "" | "lg" | "xl"; spacing: "" | "wide" };
const DEFAULTS: Prefs = { theme: "system", contrast: "", motion: "", text: "", spacing: "" };
const KEY = "tvgh-prefs";

function apply(p: Prefs) {
  const d = document.documentElement;
  d.dataset.theme = p.theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : p.theme;
  for (const k of ["contrast", "motion", "text", "spacing"] as const) {
    if (p[k]) d.dataset[k] = p[k];
    else delete d.dataset[k];
  }
}

function Choice<K extends keyof Prefs>({ legend, name, value, options, onChange }: {
  legend: string; name: K; value: Prefs[K]; options: { v: Prefs[K]; label: string }[]; onChange: (k: K, v: Prefs[K]) => void;
}) {
  return (
    <fieldset className="mb-4">
      <legend className="mb-1 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={String(o.v)} className="flex min-h-11 cursor-pointer items-center gap-2 border border-line px-3 has-[:checked]:border-accent has-[:checked]:font-semibold">
            <input type="radio" name={name} checked={value === o.v} onChange={() => onChange(name, o.v)} className="accent-[var(--accent)]" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Preferences() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { setPrefs({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }); } catch { /* storage unavailable */ }
  }, []);

  const update = <K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    apply(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); btn.current?.focus(); } }}>
      <button ref={btn} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-11 items-center gap-2 px-2 font-medium">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="M12 3v18M12 3a9 9 0 0 1 0 18" fill="currentColor" /></svg>
        <span className="sr-only sm:not-sr-only">Display</span>
      </button>
      <div id={id} hidden={!open} className="glass absolute right-0 top-full z-50 mt-2 w-[min(92vw,24rem)] p-5 shadow-xl">
        <h2 className="mb-1 font-sans text-lg font-semibold">Display preferences</h2>
        <p className="mb-4 text-sm text-muted">Saved on this device. Your system settings still apply.</p>
        <Choice legend="Theme" name="theme" value={prefs.theme} onChange={update} options={[{ v: "system", label: "System" }, { v: "light", label: "Light" }, { v: "dark", label: "Dark" }]} />
        <Choice legend="Text size" name="text" value={prefs.text} onChange={update} options={[{ v: "", label: "Standard" }, { v: "lg", label: "Large" }, { v: "xl", label: "Larger" }]} />
        <Choice legend="Contrast" name="contrast" value={prefs.contrast} onChange={update} options={[{ v: "", label: "Standard" }, { v: "more", label: "More" }]} />
        <Choice legend="Motion" name="motion" value={prefs.motion} onChange={update} options={[{ v: "", label: "Standard" }, { v: "reduce", label: "Reduced" }]} />
        <Choice legend="Text spacing" name="spacing" value={prefs.spacing} onChange={update} options={[{ v: "", label: "Standard" }, { v: "wide", label: "Wider" }]} />
        <button type="button" className="btn-quiet" onClick={() => { setPrefs(DEFAULTS); apply(DEFAULTS); try { localStorage.removeItem(KEY); } catch {} }}>
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
