"use client";

import { useActionState, useId } from "react";
import { submitFeedback, type FormState } from "@/app/actions/public";
import { FormStatus, Honeypot, SelectField, SuccessPanel, TextField } from "./Field";

const LABELS = { name: "Your name", email: "Email address", product: "Product or website", message: "Message", kind: "Type of message" };

export function FeedbackForm({ kind, products, messageLabel }: {
  kind: "ACCESSIBILITY_ISSUE" | "TESTER_SIGNUP" | "SUPPORT" | "CONTACT";
  products?: string[];
  messageLabel?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitFeedback, { ok: false, message: "" });
  const prefix = `${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-`;
  if (state.ok) return <SuccessPanel title="Message received"><p>{state.message}</p></SuccessPanel>;
  return (
    <form action={action} noValidate className="relative grid gap-6">
      <FormStatus state={state} prefix={prefix} labels={{ ...LABELS, message: messageLabel ?? LABELS.message }} />
      <input type="hidden" name="kind" value={kind} />
      <TextField name="name" prefix={prefix} label={LABELS.name} state={state} required autoComplete="name" />
      <TextField name="email" prefix={prefix} label={LABELS.email} state={state} required type="email" autoComplete="email" />
      {products && (
        <SelectField name="product" prefix={prefix} label={LABELS.product} state={state}
          options={[{ value: "", label: "Choose one" }, ...products.map((p) => ({ value: p, label: p }))]} />
      )}
      <TextField name="message" prefix={prefix} label={messageLabel ?? LABELS.message} state={state} required multiline />
      <Honeypot />
      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Sending" : "Send"}</button>
      </div>
    </form>
  );
}
