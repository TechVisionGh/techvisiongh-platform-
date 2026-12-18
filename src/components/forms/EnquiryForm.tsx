"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitEnquiry, type FormState } from "@/app/actions/public";
import { FormStatus, Honeypot, SelectField, SuccessPanel, TextField } from "./Field";
import { DraftSaver } from "./DraftSaver";

const LABELS: Record<string, string> = {
  projectType: "Type of project", businessName: "Business or organisation", industry: "Industry", functionality: "What it needs to do",
  audience: "Who will use it", platform: "Preferred platform", budgetAmount: "Estimated budget", currency: "Currency",
  completionDate: "Preferred completion date", paymentPreference: "Payment preference", accessibilityNeeds: "Accessibility requirements",
  existingUrl: "Existing website or app", documents: "Supporting documents", name: "Your name", email: "Email address", phone: "Phone or WhatsApp",
  consent: "Permission to reply",
};

const PROJECT_TYPES = [
  "Corporate website", "E-commerce or marketplace", "Android application", "Desktop software", "Custom business system",
  "School management software", "Accessibility engineering or remediation", "Assistive technology", "API or payment integration",
  "Technical SEO or performance", "Maintenance of existing software", "Training", "Consultation", "Something else",
];

export function EnquiryForm({ currencies, initialType = "" }: { currencies: string[]; initialType?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitEnquiry, {
    ok: false, message: "", values: initialType ? { projectType: initialType, currency: "GHS" } : { currency: "GHS" },
  });

  if (state.ok) {
    return (
      <SuccessPanel title="Request received">
        <p>Your reference number is <strong className="font-mono text-lg">{state.reference}</strong>. Keep it for any follow-up.</p>
        <p>We read every request and reply by email, usually within two working days. A reply is not a quotation until it says so.</p>
      </SuccessPanel>
    );
  }

  return (
    <form id="detailed-enquiry" action={action} noValidate className="relative">
      <DraftSaver formId="detailed-enquiry" storageKey="tvgh-enquiry-draft" />
      <FormStatus state={state} labels={LABELS} />
      <fieldset className="grid gap-6 border-t border-line pt-6 md:grid-cols-2">
        <legend className="mb-4 font-display text-2xl">1. The project</legend>
        <SelectField name="projectType" label={LABELS.projectType} state={state} required
          options={[{ value: "", label: "Choose one" }, ...(initialType && !PROJECT_TYPES.includes(initialType) ? [initialType] : []).concat(PROJECT_TYPES).map((t) => ({ value: t, label: t }))]} />
        <SelectField name="platform" label={LABELS.platform} state={state}
          options={["", "Web", "Android", "Windows desktop", "Web and Android", "Not sure yet"].map((v) => ({ value: v, label: v || "Choose one" }))} />
        <div className="md:col-span-2">
          <TextField name="functionality" label={LABELS.functionality} state={state} required multiline
            hint="Describe the main tasks people should be able to do. Plain language is fine." />
        </div>
        <TextField name="audience" label={LABELS.audience} state={state} multiline hint="For example: customers in Accra, school staff, blind and low-vision users." />
        <TextField name="accessibilityNeeds" label={LABELS.accessibilityNeeds} state={state} multiline hint="Screen reader support, languages, low-bandwidth use, or anything else." />
        <TextField name="existingUrl" label={LABELS.existingUrl} state={state} type="url" inputMode="url" hint="Full address, starting with https://" />
        <div className="field">
          <label htmlFor="documents">{LABELS.documents} <span className="font-normal text-muted">(optional)</span></label>
          <span id="documents-hint" className="hint">Up to 3 files: PDF, Word (.docx), PNG or JPEG, 5 MB each.</span>
          <input id="documents" name="documents" type="file" multiple accept=".pdf,.docx,.png,.jpg,.jpeg" className="input py-3"
            aria-describedby={`documents-hint${state.errors?.documents ? " documents-error" : ""}`} aria-invalid={state.errors?.documents ? true : undefined} />
          {state.errors?.documents && <span id="documents-error" className="error-text">Error: {state.errors.documents}</span>}
        </div>
      </fieldset>

      <fieldset className="mt-12 grid gap-6 border-t border-line pt-6 md:grid-cols-2">
        <legend className="mb-4 font-display text-2xl">2. Budget and timing</legend>
        <TextField name="budgetAmount" label={LABELS.budgetAmount} state={state} inputMode="decimal" hint="A rough figure helps us suggest the right scope." />
        <SelectField name="currency" label={LABELS.currency} state={state} required options={currencies.map((c) => ({ value: c, label: c === "GHS" ? "GHS (Ghana cedi)" : c }))} />
        <TextField name="completionDate" label={LABELS.completionDate} state={state} type="date" />
        <SelectField name="paymentPreference" label={LABELS.paymentPreference} state={state}
          options={["", "One payment", "Instalments by milestone", "Monthly instalments", "Discuss with me"].map((v) => ({ value: v, label: v || "Choose one" }))} />
      </fieldset>

      <fieldset className="mt-12 grid gap-6 border-t border-line pt-6 md:grid-cols-2">
        <legend className="mb-4 font-display text-2xl">3. About you</legend>
        <TextField name="name" label={LABELS.name} state={state} required autoComplete="name" />
        <TextField name="businessName" label={LABELS.businessName} state={state} autoComplete="organization" />
        <TextField name="email" label={LABELS.email} state={state} required type="email" autoComplete="email" inputMode="email" />
        <TextField name="phone" label={LABELS.phone} state={state} type="tel" autoComplete="tel" inputMode="tel" />
        <TextField name="industry" label={LABELS.industry} state={state} />
      </fieldset>

      <div className="mt-10 field">
        <label className="flex items-start gap-3 font-normal">
          <input type="checkbox" id="consent" name="consent" value="yes" className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
            aria-describedby={state.errors?.consent ? "consent-error" : undefined} aria-invalid={state.errors?.consent ? true : undefined} />
          <span>Tech Vision GH may store these details to reply to this request, as described in the <Link href="/privacy" className="underline">privacy policy</Link>.</span>
        </label>
        {state.errors?.consent && <span id="consent-error" className="error-text">Error: {state.errors.consent}</span>}
      </div>
      <Honeypot />
      <button type="submit" className="btn btn-primary mt-8" disabled={pending}>{pending ? "Sending your request" : "Send project request"}</button>
      <p role="status" className="sr-only">{pending ? "Sending your request" : ""}</p>
    </form>
  );
}
