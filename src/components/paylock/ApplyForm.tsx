"use client";

import Link from "next/link";
import { ActionForm, Input } from "@/components/admin/ui";
import { KeptCheck } from "./Forms";
import { applyForPaylock } from "@/app/paylock-apply-actions";

export function ApplyForm() {
  return (
    <ActionForm action={applyForPaylock} submit="Apply and confirm my email" idPrefix="ap-" labels={{ companyName: "Company name", contactName: "Your name", email: "Email", phone: "Phone", password: "Password", agree: "Terms" }}>
      <Input f={{ name: "companyName", label: "Company name", required: true, autoComplete: "organization" }} />
      <Input f={{ name: "contactName", label: "Your name", required: true, autoComplete: "name" }} />
      <Input f={{ name: "email", label: "Email address", type: "email", required: true, autoComplete: "email", hint: "We send a code here. It also becomes your sign-in." }} />
      <Input f={{ name: "phone", label: "Phone number", type: "tel", required: true, autoComplete: "tel", hint: "For alerts about your clients' websites." }} />
      <Input f={{ name: "website", label: "Your company website", hint: "Optional" }} />
      <Input f={{ name: "password", label: "Choose a password", type: "password", required: true, autoComplete: "new-password", hint: "At least 12 characters." }} />
      <div aria-hidden="true" className="hidden"><label htmlFor="ap-fax">Leave empty</label><input id="ap-fax" name="fax" tabIndex={-1} autoComplete="off" /></div>
      <KeptCheck name="agree" label="I agree to the terms of service and will keep the PayLock code on my clients' websites until they are fully paid" initial={false} />
      <p className="text-sm"><Link href="/terms" className="underline">Terms of service</Link> · <Link href="/privacy" className="underline">Privacy policy</Link></p>
    </ActionForm>
  );
}
