"use client";

import { createContext, useActionState, useContext, useEffect, useRef } from "react";
import type { AdminState } from "@/app/admin/actions";

export function Status({ state, labels = {}, prefix = "" }: { state: AdminState; labels?: Record<string, string>; prefix?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state.message) ref.current?.focus(); }, [state]);
  if (!state.message) return null;
  const errs = Object.entries(state.errors ?? {});
  return (
    <div ref={ref} tabIndex={-1} className={`mb-6 border-2 p-4 ${state.ok ? "border-ok" : "border-danger"}`}>
      <p className={`font-semibold ${state.ok ? "text-ok" : "text-danger"}`}>{state.message}</p>
      {errs.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {errs.map(([k, m]) => <li key={k}><a href={`#${prefix}f-${k}`} className="underline">{labels[k] ?? k}: {m}</a></li>)}
        </ul>
      )}
    </div>
  );
}

type Simple = { name: string; label: string; type?: string; hint?: string; required?: boolean; defaultValue?: string; autoComplete?: string; inputMode?: "numeric" };

const StateCtx = createContext<AdminState>({ ok: false, message: "" });
/** The last result of the surrounding ActionForm, so choices can be kept after an error. */
export const useFormResult = () => useContext(StateCtx);
const PrefixCtx = createContext("");

export function Input({ f }: { f: Simple }) {
  const state = useContext(StateCtx);
  const id = `${useContext(PrefixCtx)}f-${f.name}`;
  const err = state.errors?.[f.name];
  const desc = [f.hint ? `${id}-h` : "", err ? `${id}-e` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{f.label}</label>
      {f.hint && <span id={`${id}-h`} className="hint">{f.hint}</span>}
      <input id={id} name={f.name} type={f.type ?? "text"} required={f.required} autoComplete={f.autoComplete} inputMode={f.inputMode}
        defaultValue={state.values?.[f.name] ?? f.defaultValue ?? ""} className="input" aria-invalid={err ? true : undefined} aria-describedby={desc} />
      {err && <span id={`${id}-e`} className="error-text">Error: {err}</span>}
    </div>
  );
}

/** A small form bound to a server action, with focus moved to the result message. */
export function ActionForm({ action, children, submit, labels, idPrefix = "" }: {
  action: (s: AdminState, fd: FormData) => Promise<AdminState>;
  children: React.ReactNode;
  submit: string;
  labels?: Record<string, string>;
  idPrefix?: string;
}) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, { ok: false, message: "" });
  return (
    <form action={formAction} noValidate className="grid gap-5">
      <Status state={state} labels={labels} prefix={idPrefix} />
      <PrefixCtx.Provider value={idPrefix}><StateCtx.Provider value={state}>{children}</StateCtx.Provider></PrefixCtx.Provider>
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Working" : submit}</button></div>
    </form>
  );
}

export function ConfirmButton({ label, confirmText, className = "btn btn-ghost" }: { label: string; confirmText: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => { if (!window.confirm(confirmText)) e.preventDefault(); }}
    >
      {label}
    </button>
  );
}

export function TextArea({ f, rows = 8 }: { f: Simple; rows?: number }) {
  const state = useContext(StateCtx);
  const id = `${useContext(PrefixCtx)}f-${f.name}`;
  const err = state.errors?.[f.name];
  const desc = [f.hint ? `${id}-h` : "", err ? `${id}-e` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{f.label}</label>
      {f.hint && <span id={`${id}-h`} className="hint">{f.hint}</span>}
      <textarea id={id} name={f.name} rows={rows} defaultValue={f.defaultValue ?? ""} className="input" aria-invalid={err ? true : undefined} aria-describedby={desc} />
      {err && <span id={`${id}-e`} className="error-text">Error: {err}</span>}
    </div>
  );
}

export function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 h-5 w-5 accent-[var(--accent)]" />
      <span>{label}</span>
    </label>
  );
}
