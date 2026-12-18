"use client";

import { useActionState } from "react";
import { submitQuickEnquiry, type FormState } from "@/app/actions/public";
import { FormStatus, Honeypot, SelectField, SuccessPanel, TextField } from "./Field";

const TYPES = ["Website", "Online shop or marketplace", "Android app", "Windows software", "School or business system", "Accessibility help", "Training", "Not sure yet"];
const LABELS = { name: "Your name", contact: "Phone number or email", projectType: "Type of project", description: "Short description" };

export function QuickEnquiryForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitQuickEnquiry, { ok: false, message: "" });
  if (state.ok) {
    return (
      <SuccessPanel title="Request received">
        <p>Your reference number is <strong className="font-mono text-lg">{state.reference}</strong>.</p>
        <p>We will contact you using the details you gave, usually within two working days.</p>
      </SuccessPanel>
    );
  }
  return (
    <form action={action} noValidate className="relative grid gap-5">
      <FormStatus state={state} labels={LABELS} prefix="q-" />
      <TextField prefix="q-" name="name" label={LABELS.name} state={state} required autoComplete="name" />
      <TextField prefix="q-" name="contact" label={LABELS.contact} state={state} required autoComplete="email" hint="We reply by phone, WhatsApp or email, whichever you give." />
      <SelectField prefix="q-" name="projectType" label={LABELS.projectType} state={state} required options={[{ value: "", label: "Choose one" }, ...TYPES.map((t) => ({ value: t, label: t }))]} />
      <TextField prefix="q-" name="description" label={LABELS.description} state={state} required multiline hint="A few sentences is enough." />
      <Honeypot />
      <div><button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Send request"}</button></div>
    </form>
  );
}
