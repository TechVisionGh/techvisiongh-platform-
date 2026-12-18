"use client";

import { useEffect, useRef } from "react";
import type { FormState } from "@/app/actions/public";

type Common = { name: string; label: string; hint?: string; state: FormState; required?: boolean; prefix?: string };

function describedBy(id: string, hint?: string, error?: string) {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export function TextField({ name, label, hint, state, required, prefix = "", type = "text", autoComplete, multiline, inputMode }: Common & {
  type?: string; autoComplete?: string; multiline?: boolean; inputMode?: "numeric" | "decimal" | "email" | "tel" | "url";
}) {
  const error = state.errors?.[name];
  const id = `${prefix}${name}`;
  const props = {
    id,
    name,
    className: "input",
    required,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": describedBy(id, hint, error),
    defaultValue: state.values?.[name] ?? "",
    autoComplete,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}<span className="font-normal text-muted">{required ? " (required)" : " (optional)"}</span></label>
      {hint && <span id={`${id}-hint`} className="hint">{hint}</span>}
      {multiline ? <textarea {...props} rows={5} /> : <input {...props} type={type} inputMode={inputMode} />}
      {error && <span id={`${id}-error`} className="error-text">Error: {error}</span>}
    </div>
  );
}

export function SelectField({ name, label, hint, state, required, prefix = "", options }: Common & { options: { value: string; label: string }[] }) {
  const error = state.errors?.[name];
  const id = `${prefix}${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}<span className="font-normal text-muted">{required ? " (required)" : " (optional)"}</span></label>
      {hint && <span id={`${id}-hint`} className="hint">{hint}</span>}
      <select id={id} name={name} className="input" required={required} defaultValue={state.values?.[name] ?? ""}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <span id={`${id}-error`} className="error-text">Error: {error}</span>}
    </div>
  );
}

export function Honeypot() {
  // Hidden from people and assistive technology; automated scripts tend to fill it.
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>Leave this empty<input type="text" name="website_confirm" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
}

/** Error summary that receives focus after a failed submission, with links to each field. */
export function FormStatus({ state, labels, prefix = "" }: { state: FormState; labels: Record<string, string>; prefix?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.message && !state.ok) ref.current?.focus();
  }, [state]);
  if (!state.message || state.ok) return null;
  const errs = Object.entries(state.errors ?? {});
  return (
    <div ref={ref} tabIndex={-1} className="mb-8 border-2 border-danger p-5" aria-labelledby={`${prefix}error-summary`}>
      <h2 id={`${prefix}error-summary`} className="font-sans text-lg font-semibold text-danger">{state.message}</h2>
      {errs.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {errs.map(([k, m]) => <li key={k}><a href={`#${prefix}${k}`} className="underline">{labels[k] ?? k}: {m}</a></li>)}
        </ul>
      )}
    </div>
  );
}

export function SuccessPanel({ title, children }: { title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="border-l-4 border-ok bg-surface p-6">
      <h2 ref={ref} tabIndex={-1} className="text-2xl">{title}</h2>
      <div className="mt-3 space-y-2">{children}</div>
    </div>
  );
}
