"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { submitEstimateEnquiry, type FormState } from "@/app/actions/public";
import {
  DEPOSIT_PERCENT, EXTRAS, GRACE_DAYS, INSTALMENT_MINIMUM, MAX_PAGES, PAGE_PRICE, PLANS,
  cedis, computeEstimate, extraIncluded, planCharge,
} from "@/lib/estimate";
import { FormStatus, Honeypot, SuccessPanel, TextField } from "./Field";

export type EstimateService = { slug: string; name: string; priceFrom: number; note: string };

const LABELS = { service: "Type of project", name: "Your name", contact: "Phone number or email", description: "Anything else", agree: "Confirmation" };
const legend = "mb-4 font-display text-2xl";
const option = "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-[:checked]:border-accent has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";
const box = "mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]";

export function EstimateForm({ services }: { services: EstimateService[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitEstimateEnquiry, { ok: false, message: "" });
  const kept = state.values ?? {};
  const [service, setService] = useState(kept.service || services[0]?.slug || "");
  const [extras, setExtras] = useState<string[]>([]);
  const [pages, setPages] = useState(0);
  const [plan, setPlan] = useState(kept.plan || "full");

  const chosen = services.find((s) => s.slug === service) ?? services[0];
  const est = useMemo(
    () => computeEstimate({ basePrice: chosen?.priceFrom ?? 0, serviceSlug: chosen?.slug ?? "", extras, pages, plan }),
    [chosen, extras, pages, plan],
  );

  if (state.ok) {
    return (
      <SuccessPanel title="Estimate request received">
        <p>Your reference number is <strong className="font-mono text-lg">{state.reference}</strong>.</p>
        <p>We will check the details and send your written quotation, usually within two working days. Nothing is payable until you accept it.</p>
      </SuccessPanel>
    );
  }
  if (!chosen) return <p>Online estimates are not available right now. Please <Link href="/start-a-project" className="underline">send a project request</Link> instead.</p>;

  const toggle = (id: string) => setExtras((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <form action={action} noValidate className="relative">
        <FormStatus state={state} labels={LABELS} prefix="e-" />

        <fieldset>
          <legend className={legend}>1. What do you need?</legend>
          <ul className="grid gap-3">
            {services.map((s) => (
              <li key={s.slug}>
                <label className={option}>
                  <input type="radio" name="service" value={s.slug} checked={service === s.slug} onChange={() => setService(s.slug)} className={box} />
                  <span className="grow">
                    <span className="block font-semibold">{s.name}</span>
                    {s.note && <span className="block text-sm text-muted">{s.note}</span>}
                  </span>
                  <span className="whitespace-nowrap font-semibold">from {cedis(s.priceFrom)}</span>
                </label>
              </li>
            ))}
          </ul>
          {state.errors?.service && <p id="e-service" className="error-text mt-2">Error: {state.errors.service}</p>}
        </fieldset>

        <fieldset className="mt-10 border-t border-line pt-6">
          <legend className={legend}>2. Extra features</legend>
          <p className="mb-4 text-muted">Tick what you need. Features already part of your project type show as included.</p>
          <ul className="grid gap-3">
            {EXTRAS.map((x) => {
              const inc = extraIncluded(x, chosen.slug);
              return (
                <li key={x.id}>
                  <label className={option}>
                    <input type="checkbox" name="extras" value={x.id} checked={inc || extras.includes(x.id)} disabled={inc} onChange={() => toggle(x.id)} className={box} />
                    <span className="grow">
                      <span className="block font-semibold">{x.name}</span>
                      <span className="block text-sm text-muted">{x.note}</span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">{inc ? "Included" : `+ ${cedis(x.price)}`}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="field mt-6">
            <label htmlFor="e-pages">Extra pages or screens<span className="font-normal text-muted"> (optional)</span></label>
            <span id="e-pages-hint" className="hint">{cedis(PAGE_PRICE)} each, up to {MAX_PAGES}.</span>
            <input id="e-pages" name="pages" type="number" inputMode="numeric" min={0} max={MAX_PAGES} step={1} value={pages}
              onChange={(e) => setPages(Math.max(0, Math.min(MAX_PAGES, Math.floor(Number(e.target.value) || 0))))}
              aria-describedby="e-pages-hint" className="input max-w-40" />
          </div>
        </fieldset>

        <fieldset className="mt-10 border-t border-line pt-6">
          <legend className={legend}>3. How do you want to pay?</legend>
          <ul className="grid gap-3">
            {PLANS.map((p) => {
              const off = p.months > 0 && !est.instalmentsAllowed;
              return (
                <li key={p.id}>
                  <label className={option}>
                    <input type="radio" name="plan" value={p.id} checked={est.plan.id === p.id} disabled={off} onChange={() => setPlan(p.id)} className={box} />
                    <span className="grow">
                      <span className="block font-semibold">{p.name}</span>
                      <span className="block text-sm text-muted">
                        {p.months
                          ? `${DEPOSIT_PERCENT}% deposit, then ${p.months} monthly payments. Adds ${p.percent}% (at least ${cedis(p.minimum)}).`
                          : `${DEPOSIT_PERCENT}% deposit, then two payments as milestones are delivered.`}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">{off ? "Not available" : p.months ? `+ ${cedis(planCharge(p, est.subtotal))}` : "No charge"}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-muted">
            Instalment plans are for estimates of {cedis(INSTALMENT_MINIMUM)} or more. On an instalment plan we host your website until the last payment. If a payment is more than {GRACE_DAYS} days late, the website is paused until it is paid; nothing is deleted. <Link href="/instalments" className="underline">Read the full instalment terms</Link>.
          </p>
        </fieldset>

        <fieldset className="mt-10 grid gap-5 border-t border-line pt-6">
          <legend className={legend}>4. Your details</legend>
          <TextField prefix="e-" name="name" label={LABELS.name} state={state} required autoComplete="name" />
          <TextField prefix="e-" name="contact" label={LABELS.contact} state={state} required autoComplete="email" hint="We reply by phone, WhatsApp or email, whichever you give." />
          <TextField prefix="e-" name="description" label={LABELS.description} state={state} multiline hint="Your business, a website you like, or your deadline." />
          <div className="field">
            <label className="flex items-start gap-3 font-normal">
              <input type="checkbox" id="e-agree" name="agree" value="yes" className={box}
                aria-describedby={state.errors?.agree ? "e-agree-error" : undefined} aria-invalid={state.errors?.agree ? true : undefined} />
              <span>I understand this is an estimate. Tech Vision GH confirms the final price in a written quotation before I pay anything, and I have read the instalment terms.</span>
            </label>
            {state.errors?.agree && <span id="e-agree-error" className="error-text">Error: {state.errors.agree}</span>}
          </div>
        </fieldset>

        <Honeypot />
        <button type="submit" className="btn btn-primary mt-8" disabled={pending}>{pending ? "Sending your request" : "Send my estimate request"}</button>
        <p role="status" className="sr-only">{pending ? "Sending your request" : ""}</p>
      </form>

      <aside aria-labelledby="e-summary" className="card p-6 lg:sticky lg:top-6">
        <h2 id="e-summary" className="text-2xl">Your estimate</h2>
        <p className="mt-3 font-display text-4xl font-semibold tabular-nums md:text-5xl">{cedis(est.total)}</p>
        <p className="text-muted">{est.plan.name}</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {est.lines.map((l) => (
            <li key={l.label} className="flex justify-between gap-4 py-2"><span>{l.label}</span><span className="whitespace-nowrap tabular-nums">{cedis(l.amount)}</span></li>
          ))}
          {est.charge > 0 && (
            <li className="flex justify-between gap-4 py-2"><span>Instalment charge ({est.plan.percent}%)</span><span className="whitespace-nowrap tabular-nums">{cedis(est.charge)}</span></li>
          )}
          <li className="flex justify-between gap-4 py-2 font-semibold"><span>Total</span><span className="whitespace-nowrap tabular-nums">{cedis(est.total)}</span></li>
        </ul>
        <h3 className="mt-6 text-lg font-semibold">Payment schedule</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 tabular-nums">
          {est.schedule.map((s) => <li key={s.label}>{s.label}: {cedis(s.amount)}</li>)}
        </ol>
        <p className="mt-5 text-sm text-muted">Starting prices are for a typical project. The written quotation confirms the final price.</p>
        <p aria-live="polite" className="sr-only">Estimated total {cedis(est.total)}, {est.plan.name}. Deposit {cedis(est.schedule[0].amount)}.</p>
      </aside>
    </div>
  );
}
