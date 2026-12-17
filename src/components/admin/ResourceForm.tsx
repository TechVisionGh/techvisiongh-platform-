"use client";

import { useActionState } from "react";
import type { AdminState } from "@/app/admin/actions";
import type { FieldDef } from "@/lib/admin/resources";
import { Status } from "./ui";

type Option = { value: string; label: string };

function Field({ def, value, error, refOptions }: { def: FieldDef; value: string; error?: string; refOptions: Option[] }) {
  const id = `f-${def.name}`;
  const desc = [def.hint ? `${id}-h` : "", error ? `${id}-e` : ""].filter(Boolean).join(" ") || undefined;
  const common = { id, name: def.name, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": desc };

  if (def.type === "checkbox") {
    return (
      <div className="field">
        <label className="flex items-start gap-3">
          <input type="checkbox" {...common} defaultChecked={value === "on"} className="mt-1 h-5 w-5 accent-[var(--accent)]" />
          <span>{def.label}</span>
        </label>
        {def.hint && <span id={`${id}-h`} className="hint mt-1">{def.hint}</span>}
        {error && <span id={`${id}-e`} className="error-text">Error: {error}</span>}
      </div>
    );
  }

  let control: React.ReactNode;
  switch (def.type) {
    case "textarea":
    case "lines":
    case "capabilities":
    case "gallery":
      control = <textarea {...common} defaultValue={value} rows={def.type === "textarea" ? 4 : 6} className="input" required={def.required} />;
      break;
    case "markdown":
      control = <textarea {...common} defaultValue={value} rows={10} className="input font-mono text-sm" required={def.required} />;
      break;
    case "select":
    case "business":
    case "product": {
      const options = def.type === "select" ? def.options ?? [] : [{ value: "", label: "None" }, ...refOptions];
      control = (
        <select {...common} defaultValue={value} className="input" required={def.required}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    }
    default:
      control = (
        <input {...common} defaultValue={value} className="input" required={def.required}
          type={def.type === "date" ? "date" : def.type === "datetime" ? "datetime-local" : def.type === "number" ? "text" : def.type === "url" ? "url" : "text"}
          inputMode={def.type === "number" ? "numeric" : undefined} />
      );
  }
  return (
    <div className="field">
      <label htmlFor={id}>{def.label}{def.required ? "" : <span className="font-normal text-muted"> (optional)</span>}</label>
      {def.hint && <span id={`${id}-h`} className="hint">{def.hint}{def.type === "markdown" ? " Formatting: Markdown." : ""}{def.type === "datetime" ? " Time is in GMT (Accra)." : ""}</span>}
      {!def.hint && def.type === "markdown" && <span id={`${id}-h`} className="hint">Formatting: Markdown (## for headings, - for lists).</span>}
      {control}
      {error && <span id={`${id}-e`} className="error-text">Error: {error}</span>}
    </div>
  );
}

export function ResourceForm({ fields, initial, action, refOptions, submitLabel }: {
  fields: FieldDef[];
  initial: Record<string, string>;
  action: (s: AdminState, fd: FormData) => Promise<AdminState>;
  refOptions: Option[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, { ok: false, message: "", values: initial });
  const values = state.values ?? initial;
  const groups = Array.from(new Set(fields.map((f) => f.group ?? "Details")));
  const labels = Object.fromEntries(fields.map((f) => [f.name, f.label]));

  return (
    <form action={formAction} noValidate>
      <Status state={state} labels={labels} />
      {groups.map((g) => (
        <fieldset key={g} className="mb-10 grid gap-6 border-t border-line pt-6">
          <legend className="pr-3 font-display text-2xl">{g}</legend>
          {fields.filter((f) => (f.group ?? "Details") === g).map((f) => (
            <Field key={f.name} def={f} value={values[f.name] ?? ""} error={state.errors?.[f.name]} refOptions={refOptions} />
          ))}
        </fieldset>
      ))}
      <div className="sticky bottom-0 border-t border-line bg-paper py-4">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving" : submitLabel}</button>
      </div>
    </form>
  );
}
