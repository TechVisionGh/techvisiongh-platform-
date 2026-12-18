"use client";

import { ActionForm, Check, Input, TextArea, useFormResult } from "@/components/admin/ui";
import type { AdminState } from "@/app/admin/actions";

type Act = (s: AdminState, fd: FormData) => Promise<AdminState>;

/** A radio button that stays chosen after the form comes back with an error (React resets forms after each submit). */
function Choice({ name, value, label, initial }: { name: string; value: string; label: string; initial: boolean }) {
  const r = useFormResult();
  const kept = r.values?.[name];
  return (
    <label className="flex items-center gap-3">
      <input type="radio" name={name} value={value} defaultChecked={kept ? kept === value : initial} className="h-5 w-5" /> {label}
    </label>
  );
}

export function KeptCheck({ name, label, initial }: { name: string; label: string; initial: boolean }) {
  const r = useFormResult();
  const kept = r.values && name in r.values ? r.values[name] === "on" : initial;
  return <Check key={String(kept)} name={name} label={label} defaultChecked={kept} />;
}

/** Add a client website with its payment plan. Two ways: build from a total, or type each instalment. */
export function AddSiteForm({ action, today }: { action: Act; today: string }) {
  return (
    <ActionForm action={action} submit="Add website" idPrefix="site-" labels={{ name: "Website name", domain: "Website address", clientName: "Client name", clientEmail: "Client email", total: "Total price", depositPercent: "Deposit", months: "Monthly payments", start: "Start date", schedule: "Instalments", graceDays: "Days before pausing" }}>
      <Input f={{ name: "name", label: "Website name", required: true, hint: "For example: Kofi Shop website" }} />
      <Input f={{ name: "domain", label: "Website address", required: true, hint: "The bare domain, such as kofishop.com. PayLock only answers this address." }} />
      <Input f={{ name: "clientName", label: "Client name", required: true }} />
      <Input f={{ name: "clientEmail", label: "Client email", type: "email", hint: "Optional. Needed if your gateway is Paystack." }} />
      <Input f={{ name: "clientPhone", label: "Client phone", type: "tel", hint: "Optional. For payment reminders." }} />
      <Input f={{ name: "graceDays", label: "Days before pausing", inputMode: "numeric", defaultValue: "7", hint: "How many days a payment can be late before the website is paused. A warning shows during these days." }} />
      <fieldset className="grid gap-4 border border-line p-4">
        <legend className="px-1 font-semibold">Payment plan</legend>
        <Choice name="mode" value="build" label="Work it out from a total" initial />
        <div className="grid gap-4 pl-8">
          <Input f={{ name: "total", label: "Total price in cedis", inputMode: "numeric" }} />
          <Input f={{ name: "depositPercent", label: "Deposit, percent of the total", inputMode: "numeric", defaultValue: "40" }} />
          <Input f={{ name: "months", label: "Number of monthly payments after the deposit", inputMode: "numeric", defaultValue: "3" }} />
          <Input f={{ name: "start", label: "Deposit date", type: "date", defaultValue: today, hint: "Monthly payments fall on the same day each month after this." }} />
          <KeptCheck name="depositPaid" label="The deposit is already paid" initial />
        </div>
        <Choice name="mode" value="type" label="Type each instalment" initial={false} />
        <div className="pl-8">
          <TextArea rows={5} f={{ name: "schedule", label: "Instalments, one per line", hint: "Name, amount, date (year-month-day), and the word paid if it is already paid. For example: Deposit, 2400, 2027-01-05, paid" }} />
        </div>
      </fieldset>
    </ActionForm>
  );
}

export function SiteSettingsForm({ action, d }: { action: Act; d: { override: string; graceDays: number; warnDays: number; clientEmail: string; clientPhone: string } }) {
  return (
    <ActionForm action={action} submit="Save settings" idPrefix="set-" labels={{ override: "Lock mode", graceDays: "Days before pausing", warnDays: "Days before the warning" }}>
      <div className="field">
        <label htmlFor="set-f-override">Lock mode</label>
        <select id="set-f-override" name="override" className="input" defaultValue={d.override}>
          <option value="AUTO">Follow the payment plan</option>
          <option value="FORCE_UNLOCK">Keep online (for an agreed extension)</option>
          <option value="FORCE_LOCK">Pause now</option>
        </select>
      </div>
      <Input f={{ name: "graceDays", label: "Days before pausing", inputMode: "numeric", defaultValue: String(d.graceDays) }} />
      <Input f={{ name: "warnDays", label: "Days late before the warning shows", inputMode: "numeric", defaultValue: String(d.warnDays), hint: "0 shows the warning the day after the due date." }} />
      <Input f={{ name: "clientEmail", label: "Client email", type: "email", defaultValue: d.clientEmail }} />
      <Input f={{ name: "clientPhone", label: "Client phone", type: "tel", defaultValue: d.clientPhone }} />
    </ActionForm>
  );
}

export function ManualPaymentForm({ action }: { action: Act }) {
  return (
    <ActionForm action={action} submit="Record payment" idPrefix="pay-" labels={{ amount: "Amount" }}>
      <Input f={{ name: "amount", label: "Amount received in cedis", inputMode: "numeric", required: true, hint: "Money paid outside PayLock, such as cash or a bank transfer. It clears the oldest unpaid instalments." }} />
    </ActionForm>
  );
}

export function GatewayForm({ action, current }: { action: Act; current: string }) {
  return (
    <ActionForm action={action} submit="Save keys securely" idPrefix="gw-" labels={{ serviceId: "Service ID", clientKey: "Client key", secret: "Secret key", secretKey: "Paystack secret key", password: "Your password" }}>
      <fieldset className="grid gap-4 border border-line p-4">
        <legend className="px-1 font-semibold">Payment gateway</legend>
        <Choice name="provider" value="bridge" label="Bridge" initial={current !== "paystack"} />
        <div className="grid gap-4 pl-8">
          <Input f={{ name: "serviceId", label: "Bridge service ID", inputMode: "numeric" }} />
          <Input f={{ name: "clientKey", label: "Bridge client key", autoComplete: "off" }} />
          <Input f={{ name: "secret", label: "Bridge secret key", type: "password", autoComplete: "off" }} />
        </div>
        <Choice name="provider" value="paystack" label="Paystack" initial={current === "paystack"} />
        <div className="grid gap-4 pl-8">
          <Input f={{ name: "secretKey", label: "Paystack secret key", type: "password", autoComplete: "off", hint: "Starts with sk_live_. Found in Paystack, Settings, API keys." }} />
        </div>
      </fieldset>
      <Input f={{ name: "password", label: "Your PayLock account password", type: "password", autoComplete: "current-password", required: true, hint: "Asked again to protect your payment keys." }} />
    </ActionForm>
  );
}

export function ApiKeyForm({ action, askPassword }: { action: Act; askPassword: boolean }) {
  return (
    <ActionForm action={action} submit="Create a new API key" idPrefix="key-" labels={{ confirm: "Confirmation", password: "Your password" }}>
      <Check name="confirm" label="I understand the current key stops working straight away" />
      {askPassword && <Input f={{ name: "password", label: "Your PayLock account password", type: "password", autoComplete: "current-password", required: true }} />}
    </ActionForm>
  );
}

export function AddCompanyForm({ action }: { action: Act }) {
  return (
    <ActionForm action={action} submit="Add company" idPrefix="co-" labels={{ name: "Company name", slug: "Short name", email: "Email", plan: "Plan", monthlyFee: "Monthly fee" }}>
      <Input f={{ name: "name", label: "Company name", required: true }} />
      <Input f={{ name: "slug", label: "Short name", required: true, hint: "Lowercase letters, numbers and hyphens, such as acme-web" }} />
      <Input f={{ name: "email", label: "Company email", type: "email", required: true }} />
      <Input f={{ name: "phone", label: "Company phone", type: "tel" }} />
      <div className="field">
        <label htmlFor="co-f-plan">Plan</label>
        <select id="co-f-plan" name="plan" className="input" defaultValue="OWN_GATEWAY">
          <option value="OWN_GATEWAY">Own gateway: they collect their own money and pay a monthly fee</option>
          <option value="MANAGED">Managed by Tech Vision GH: clients pay into our Bridge account</option>
        </select>
      </div>
      <Input f={{ name: "monthlyFee", label: "Monthly fee in cedis", inputMode: "numeric", defaultValue: "0", hint: "For own-gateway companies." }} />
    </ActionForm>
  );
}

export function FeeForm({ action, fee }: { action: Act; fee: string }) {
  return (
    <ActionForm action={action} submit="Record fee" idPrefix="fee-" labels={{ amount: "Amount", months: "Months", method: "Paid by" }}>
      <Input f={{ name: "amount", label: "Amount received in cedis", inputMode: "numeric", defaultValue: fee, required: true }} />
      <Input f={{ name: "months", label: "Months it covers", inputMode: "numeric", defaultValue: "1" }} />
      <div className="field">
        <label htmlFor="fee-f-method">Paid by</label>
        <select id="fee-f-method" name="method" className="input" defaultValue="momo">
          <option value="momo">Mobile Money</option><option value="bank">Bank transfer</option><option value="cash">Cash</option><option value="bridge">Bridge</option>
        </select>
      </div>
      <Input f={{ name: "reference", label: "Transaction reference", hint: "Optional" }} />
    </ActionForm>
  );
}

export function OwnerForm({ action, current }: { action: Act; current: string }) {
  return (
    <ActionForm action={action} submit="Link account" idPrefix="own-" labels={{ ownerEmail: "Account email" }}>
      <Input f={{ name: "ownerEmail", label: "Email of the company's client portal account", type: "email", defaultValue: current, required: true, hint: "Create the account first in Users and permissions, with the Client role." }} />
    </ActionForm>
  );
}

export function RunRemindersForm({ action }: { action: () => Promise<AdminState> }) {
  return <ActionForm action={action} submit="Check websites and send due reminders">{null}</ActionForm>;
}

/** Instalment plan for a project request: the client's details come from the request. */
export function EnquiryPlanForm({ action, total, today, domain }: { action: Act; total: string; today: string; domain: string }) {
  return (
    <ActionForm action={action} submit="Create instalment plan" idPrefix="plan-" labels={{ domain: "Website address", total: "Total price", depositPercent: "Deposit", months: "Monthly payments", start: "Deposit date", graceDays: "Days before pausing" }}>
      <Input f={{ name: "domain", label: "Website address", required: true, defaultValue: domain, hint: "The domain the finished website will use, such as kofishop.com" }} />
      <Input f={{ name: "total", label: "Total price in cedis", inputMode: "numeric", defaultValue: total, required: true }} />
      <Input f={{ name: "depositPercent", label: "Deposit, percent of the total", inputMode: "numeric", defaultValue: "40" }} />
      <Input f={{ name: "months", label: "Number of monthly payments after the deposit", inputMode: "numeric", defaultValue: "3" }} />
      <Input f={{ name: "start", label: "Deposit date", type: "date", defaultValue: today }} />
      <KeptCheck name="depositPaid" label="The deposit is already paid" initial={false} />
      <Input f={{ name: "graceDays", label: "Days late before the website pauses", inputMode: "numeric", defaultValue: "7" }} />
    </ActionForm>
  );
}

export function VerifyEmailForm({ action }: { action: Act }) {
  return (
    <ActionForm action={action} submit="Confirm email" idPrefix="ver-" labels={{ code: "Code" }}>
      <Input f={{ name: "code", label: "6-digit code from the email", inputMode: "numeric", autoComplete: "one-time-code", required: true }} />
    </ActionForm>
  );
}

export function ResendCodeForm({ action, label = "Send a new code" }: { action: () => Promise<AdminState>; label?: string }) {
  return <ActionForm action={action} submit={label}>{null}</ActionForm>;
}

/** Pay the PayLock monthly fee to Tech Vision GH: Mobile Money prompt or card. */
export function FeePayForm({ action, fee }: { action: Act; fee: number }) {
  const opts = [1, 3, 6, 12];
  return (
    <ActionForm action={action} submit="Pay now" idPrefix="fee2-" labels={{ months: "Months", number: "Mobile Money number" }}>
      <div className="field">
        <label htmlFor="fee2-f-months">How many months</label>
        <select id="fee2-f-months" name="months" className="input" defaultValue="1">
          {opts.map((m) => <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}: GHS {(fee * m).toLocaleString("en-GH", { minimumFractionDigits: 2 })}</option>)}
        </select>
      </div>
      <fieldset className="grid gap-4 border border-line p-4">
        <legend className="px-1 font-semibold">Pay by</legend>
        <Choice name="method" value="momo" label="Mobile Money" initial />
        <div className="grid gap-4 pl-8">
          <Input f={{ name: "number", label: "Mobile Money number", type: "tel", autoComplete: "tel", hint: "A payment prompt appears on this phone." }} />
          <fieldset><legend>Network</legend><div className="mt-1 flex flex-wrap gap-4">
            <Choice name="network" value="MTN" label="MTN" initial />
            <Choice name="network" value="Telecel" label="Telecel" initial={false} />
            <Choice name="network" value="AirtelTigo" label="AirtelTigo" initial={false} />
          </div></fieldset>
        </div>
        <Choice name="method" value="card" label="Card (Visa, Mastercard, American Express)" initial={false} />
      </fieldset>
    </ActionForm>
  );
}

export function WebhookForm({ action, url, hasSecret }: { action: Act; url: string; hasSecret: boolean }) {
  return (
    <ActionForm action={action} submit="Save notification settings" idPrefix="wh-" labels={{ webhookUrl: "Notification address", password: "Your password" }}>
      <Input f={{ name: "webhookUrl", label: "Notification address (webhook URL)", type: "url", defaultValue: url, hint: "An https address on your own server. Leave empty to switch notifications off." }} />
      {hasSecret && <Check name="newSecret" label="Create a new webhook secret (the old one stops working)" />}
      <Check name="sendTest" label="Send a test notification after saving" />
      <Input f={{ name: "password", label: "Your PayLock account password", type: "password", autoComplete: "current-password", hint: hasSecret ? "Needed only for a new secret." : "Needed to create your webhook secret." }} />
    </ActionForm>
  );
}

export function SignupFeeForm({ action, fee }: { action: Act; fee: number }) {
  return (
    <ActionForm action={action} submit="Save fee" idPrefix="sf-" labels={{ fee: "Monthly fee" }}>
      <Input f={{ name: "fee", label: "Monthly fee for new companies, in cedis", inputMode: "numeric", defaultValue: String(fee) }} />
    </ActionForm>
  );
}

export function CompanySwitchForm({ action, active }: { action: Act; active: boolean }) {
  return (
    <ActionForm action={action} submit="Save" idPrefix="sw-" labels={{}}>
      <KeptCheck name="active" label="Company is switched on" initial={active} />
    </ActionForm>
  );
}

export function SmsSettingsForm({ action, sender, hasKey }: { action: Act; sender: string; hasKey: boolean }) {
  return (
    <ActionForm action={action} submit="Save text message settings" idPrefix="sms-" labels={{ vasKey: "Moolre key", sender: "Sender name" }}>
      <Input f={{ name: "vasKey", label: "Moolre VAS key", type: "password", autoComplete: "off", hint: hasKey ? "A key is saved. Leave this empty to keep it, or paste a new one to replace it." : "From your Moolre account. It is stored encrypted and never shown again." }} />
      <Input f={{ name: "sender", label: "Sender name", defaultValue: sender, hint: "What phones show as the sender. 3 to 11 letters or numbers, approved by Moolre." }} />
      {hasKey && <Check name="remove" label="Remove the saved key and switch text messages off" />}
    </ActionForm>
  );
}

export function SmsTestForm({ action }: { action: Act }) {
  return (
    <ActionForm action={action} submit="Send a test message" idPrefix="smst-" labels={{ phone: "Phone number" }}>
      <Input f={{ name: "phone", label: "Send a test to this number", type: "tel", autoComplete: "tel" }} />
    </ActionForm>
  );
}
