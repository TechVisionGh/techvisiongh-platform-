"use client";

import { useActionState } from "react";
import { subscribe, type FormState } from "@/app/actions/public";
import { Honeypot } from "./Field";

export function NewsletterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribe, { ok: false, message: "" });
  return (
    <form action={action} className="relative max-w-md" noValidate>
      <label htmlFor="newsletter-email" className="mb-2 block font-semibold">Release and research updates by email</label>
      <div className="flex gap-2">
        <input id="newsletter-email" name="email" type="email" autoComplete="email" required className="input !bg-[#141d31] !text-[#eef0f5]"
          aria-describedby="newsletter-status" aria-invalid={state.errors?.email ? true : undefined} />
        <button type="submit" className="btn btn-primary shrink-0" disabled={pending}>{pending ? "Sending" : "Subscribe"}</button>
      </div>
      <Honeypot />
      <p id="newsletter-status" role="status" className="mt-2 min-h-6 text-sm">{state.message}</p>
    </form>
  );
}
