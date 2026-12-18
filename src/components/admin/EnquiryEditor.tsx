"use client";

import { useActionState } from "react";
import type { AdminState } from "@/app/admin/actions";
import { Status } from "./ui";

const STATUSES = ["NEW", "IN_REVIEW", "QUOTED", "ACCEPTED", "IN_PROGRESS", "DELIVERED", "CLOSED"];

export function EnquiryEditor({ action, initial, currencies }: {
  action: (s: AdminState, fd: FormData) => Promise<AdminState>;
  initial: Record<string, string>;
  currencies: string[];
}) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, { ok: false, message: "" });
  const err = (k: string) => state.errors?.[k];
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <Status state={state} labels={{ quoteAmount: "Quotation", clientEmail: "Client account" }} />
      <div className="field">
        <label htmlFor="f-status">Status</label>
        <select id="f-status" name="status" defaultValue={initial.status} className="input">
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <div className="field">
          <label htmlFor="f-quoteAmount">Quotation amount</label>
          <input id="f-quoteAmount" name="quoteAmount" inputMode="decimal" defaultValue={initial.quoteAmount} className="input" aria-invalid={err("quoteAmount") ? true : undefined} aria-describedby={err("quoteAmount") ? "e-q" : undefined} />
          {err("quoteAmount") && <span id="e-q" className="error-text">Error: {err("quoteAmount")}</span>}
        </div>
        <div className="field">
          <label htmlFor="f-quoteCurrency">Currency</label>
          <select id="f-quoteCurrency" name="quoteCurrency" defaultValue={initial.quoteCurrency} className="input">
            {currencies.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="f-milestones">Milestones</label>
        <span id="h-ms" className="hint">One per line: title | pending, in-progress or done. Clients see these in the portal.</span>
        <textarea id="f-milestones" name="milestones" rows={5} defaultValue={initial.milestones} className="input" aria-describedby="h-ms" />
      </div>
      <div className="field">
        <label htmlFor="f-clientMessage">Message shown to the client</label>
        <textarea id="f-clientMessage" name="clientMessage" rows={4} defaultValue={initial.clientMessage} className="input" />
      </div>
      <div className="field">
        <label htmlFor="f-deliveryInfo">Delivery information shown to the client</label>
        <span id="h-di" className="hint">Links, handover notes and access instructions. Never put passwords here.</span>
        <textarea id="f-deliveryInfo" name="deliveryInfo" rows={4} defaultValue={initial.deliveryInfo} className="input" aria-describedby="h-di" />
      </div>
      <div className="field">
        <label htmlFor="f-clientEmail">Client portal account email</label>
        <span id="h-ce" className="hint">Links this enquiry to a client account so they can follow it in the portal. Leave empty for none.</span>
        <input id="f-clientEmail" name="clientEmail" type="email" defaultValue={initial.clientEmail} className="input" aria-describedby={`h-ce${err("clientEmail") ? " e-ce" : ""}`} aria-invalid={err("clientEmail") ? true : undefined} />
        {err("clientEmail") && <span id="e-ce" className="error-text">Error: {err("clientEmail")}</span>}
      </div>
      <div className="field">
        <label htmlFor="f-internalNotes">Internal notes</label>
        <span id="h-in" className="hint">Staff only. Never shown to the client.</span>
        <textarea id="f-internalNotes" name="internalNotes" rows={5} defaultValue={initial.internalNotes} className="input" aria-describedby="h-in" />
      </div>
      <div><button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save enquiry"}</button></div>
    </form>
  );
}
