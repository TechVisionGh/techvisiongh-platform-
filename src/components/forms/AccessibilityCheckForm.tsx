"use client";

import { useActionState } from "react";
import { submitAccessibilityCheck, type FormState } from "@/app/actions/public";
import { FormStatus, Honeypot, SuccessPanel, TextField } from "./Field";

const LABELS = { name: "Your name", contact: "Phone number or email", websiteUrl: "Website address", concerns: "Anything you are worried about" };

export function AccessibilityCheckForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitAccessibilityCheck, { ok: false, message: "" });
  if (state.ok) {
    return (
      <SuccessPanel title="Request received">
        <p>Your reference number is <strong className="font-mono text-lg">{state.reference}</strong>.</p>
        <p>We will test your site with a screen reader and the keyboard, then send you a short written summary, usually within five working days.</p>
      </SuccessPanel>
    );
  }
  return (
    <form action={action} noValidate className="relative grid gap-5">
      <FormStatus state={state} labels={LABELS} prefix="ac-" />
      <TextField prefix="ac-" name="websiteUrl" label={LABELS.websiteUrl} state={state} required type="url" inputMode="url" autoComplete="url" hint="The full address, for example https://example.com" />
      <TextField prefix="ac-" name="name" label={LABELS.name} state={state} required autoComplete="name" />
      <TextField prefix="ac-" name="contact" label={LABELS.contact} state={state} required autoComplete="email" hint="We send the summary by WhatsApp or email, whichever you give." />
      <TextField prefix="ac-" name="concerns" label={LABELS.concerns} state={state} multiline hint="For example: customers cannot finish checkout, or a complaint you received." />
      <Honeypot />
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Request my free check"}</button></div>
      <p role="status" className="sr-only">{pending ? "Sending your request" : ""}</p>
    </form>
  );
}
