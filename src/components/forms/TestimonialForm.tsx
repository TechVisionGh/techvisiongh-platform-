"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitTestimonial, type FormState } from "@/app/actions/public";
import { FormStatus, Honeypot, SelectField, SuccessPanel, TextField } from "./Field";

const LABELS = { name: "Your name", role: "Your role and business", projectRef: "Which project or product", quote: "Your experience", consent: "Permission" };

export function TestimonialForm({ projects }: { projects: { slug: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitTestimonial, { ok: false, message: "" });
  if (state.ok) return <SuccessPanel title="Thank you"><p>{state.message}</p></SuccessPanel>;
  return (
    <form action={action} noValidate className="relative grid gap-5">
      <FormStatus state={state} labels={LABELS} prefix="t-" />
      <TextField prefix="t-" name="name" label={LABELS.name} state={state} required autoComplete="name" />
      <TextField prefix="t-" name="role" label={LABELS.role} state={state} hint="For example: Owner, Prime Farms. Leave empty to show your name only." />
      <SelectField prefix="t-" name="projectRef" label={LABELS.projectRef} state={state}
        options={[{ value: "", label: "Choose one" }, ...projects.map((p) => ({ value: p.slug, label: p.name })), { value: "other", label: "Something else" }]} />
      <TextField prefix="t-" name="quote" label={LABELS.quote} state={state} required multiline
        hint="What problem did you have, what did we build or fix, and what changed for you? Two to four sentences is perfect." />
      <div className="field">
        <label className="flex items-start gap-3 font-normal">
          <input type="checkbox" id="t-consent" name="consent" value="yes" className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
            aria-describedby={state.errors?.consent ? "t-consent-error" : undefined} aria-invalid={state.errors?.consent ? true : undefined} />
          <span>Tech Vision GH may contact me to confirm these words and publish them with my name, as described in the <Link href="/privacy" className="underline">privacy policy</Link>.</span>
        </label>
        {state.errors?.consent && <span id="t-consent-error" className="error-text">Error: {state.errors.consent}</span>}
      </div>
      <Honeypot />
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Share my experience"}</button></div>
      <p role="status" className="sr-only">{pending ? "Sending" : ""}</p>
    </form>
  );
}
