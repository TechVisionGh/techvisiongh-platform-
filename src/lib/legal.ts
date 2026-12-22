import { db } from "./db";

export type LegalKey = "privacy" | "terms" | "accessibility-statement" | "security" | "support-policy" | "instalments";

export const LEGAL_TITLES: Record<LegalKey, string> = {
  privacy: "Privacy policy",
  terms: "Terms of service",
  "accessibility-statement": "Accessibility statement",
  security: "Responsible vulnerability disclosure",
  "support-policy": "Service and support policy",
  instalments: "Instalment development plans",
};

// Starting texts. Administrators edit them in Dashboard > Settings > Policies.
// Have a qualified adviser review them before relying on them.
export const LEGAL_DEFAULTS: Record<LegalKey, string> = {
  instalments: "",
  privacy: `Tech Vision GH Digital Solution ("we") runs this website. This policy explains what we collect and why, in line with Ghana's Data Protection Act, 2012 (Act 843).

## What we collect

- **Project requests and messages**: the details you type into our forms, and any documents you attach. We use them only to reply to you and to deliver work you ask for.
- **Newsletter**: your email address, if you subscribe. Every email lets you unsubscribe.
- **Visit counts and page speed**: the page address, whether the device is a phone, tablet or computer, and how quickly the page loaded and responded. We do not record your IP address, and we do not count visits from browsers that send Do Not Track or Global Privacy Control.
- **Client portal and staff accounts**: name, email, a securely hashed password and sign-in session records.

## Cookies

We set one essential cookie, only when you sign in, to keep you signed in. Display preferences (theme, text size, contrast) are kept in your own browser's storage. We do not use advertising or tracking cookies, so we do not show a cookie banner.

## Sharing

We do not sell personal data. We share it only with the services that host this website and send our email, and when the law requires it.

## How long we keep it

We delete project requests that do not become projects within 24 months of receiving them. Client records are kept for as long as the law requires for business and tax records.

## Your rights

You may ask to see, correct or delete your personal data, or object to how we use it. Contact us using the details on the contact page. You may also complain to the Data Protection Commission of Ghana.`,

  terms: `These terms apply to your use of this website.

- Content on this website is provided for information. We work to keep it accurate, and we label products and features that are still in development.
- Free software in our download centre is provided under the licence named on its page (for example MIT or GPL). That licence governs its use.
- A reply to a project request is not a contract. Paid work starts only after both sides agree a written scope, price and payment schedule.
- Do not attempt to disrupt the website, access accounts that are not yours, or submit automated or abusive requests.
- These terms are governed by the laws of the Republic of Ghana.`,

  "accessibility-statement": `Tech Vision GH wants everyone to be able to use this website, including people who use screen readers, keyboards, magnification, voice control or switch access.

## Our target

We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA across the public website, the client portal and the administration dashboard, with some level AAA improvements such as visible focus and adjustable text spacing.

## How we check

We do not rely on automated scanners alone. Pages are checked with the keyboard and with screen readers, and we record results and open issues in our accessibility test report. If you find a problem, it will be added there.

## Display preferences

Use the "Display" button at the top of every page to change theme, text size, contrast, motion and text spacing. Your operating system settings, such as reduced motion and high contrast, are always respected.

## Known limitations

Videos from other platforms may not have captions we control. Where we publish our own videos, we provide captions and a transcript.

## Feedback

If anything on this website is hard to use, please tell us through the contact page or WhatsApp. We aim to reply within two working days.`,

  security: `We welcome reports of security vulnerabilities in this website and in software published by Tech Vision GH.

## How to report

Use the contact page, with "Security" at the start of your message, and include steps to reproduce the problem. Do not include other people's personal data.

## Please

- Test only against accounts you own, and stop if you reach data that is not yours.
- Do not run denial-of-service, spam or social-engineering tests.
- Give us reasonable time to fix the problem before you publish details.

## Our commitment

We will acknowledge your report, keep you informed, and credit you if you wish once the issue is fixed. We will not take legal action against good-faith research that follows this policy.`,

  "support-policy": `## Free software

Support for Kasa Screen Reader, Chat Media Access and other free software is given through GitHub Issues and the support forms on each download page, on a best-effort basis.

## Client projects

Each client agreement states the support period, response times and what is included. Unless your agreement says otherwise:

- Defects in work we delivered are fixed free of charge for 30 days after handover.
- Urgent problems that stop a live service are acknowledged within one working day.
- Changes and new features after handover are quoted separately or covered by a maintenance plan.`,
};

LEGAL_DEFAULTS.instalments = `Many clients pay for software in parts rather than all at once. This page explains the plans we offer and what happens if a payment is late. Your written quotation confirms the exact amounts and dates for your project; if it sets different terms, the quotation applies.

You can see an estimate for your project, with each plan's payments worked out, on the [instant estimate](/start-a-project/estimate) page.

## The plans

| Plan | Deposit before work starts | Then | Extra charge |
|---|---|---|---|
| Pay in full | 50% | Two payments, each due when a milestone is delivered | None |
| 3 months | 50% | 3 equal monthly payments | 10% of the price, at least GHS 150 |
| 6 months | 50% | 6 equal monthly payments | 20% of the price, at least GHS 300 |

Instalment plans are offered on projects of GHS 1,000 or more. The extra charge covers the cost of waiting for payment and of hosting your project while you pay. It is shown in your quotation before you agree to anything.

Website packages start at Starter GHS 1,500, Growth GHS 3,500 and Premium from GHS 7,000.

**Example.** A Growth website at GHS 3,500:

- Pay in full: GHS 3,500. Deposit GHS 1,750, then two milestone payments of GHS 875.
- 3 months: GHS 3,850. Deposit GHS 1,925, then GHS 642, GHS 642 and GHS 641.
- 6 months: GHS 4,200. Deposit GHS 2,100, then six payments of GHS 350.

## How it works

1. **Estimate or request.** Use the instant estimate, or tell us about your project and we send a written scope.
2. **Written quotation.** It lists the total price, the plan, what each payment covers and when it is due.
3. **Agreement.** Work starts when you accept the quotation in writing and pay the deposit.
4. **Milestones.** Each stage ends with something you can see and test, such as a design, a working preview or a finished feature.
5. **Hosting while you pay.** On a 3 or 6 month plan, we host your website or app until the last payment. You can use it fully from launch.
6. **Handover.** When the final payment is received, we hand over the finished software, its source code, documentation, your data and any agreed access, or move it to the hosting of your choice.

## Paying

Pay by Mobile Money or card from the payment link we send, or in the [client portal](/portal). Cash and bank transfers are recorded by us. You can pay early or clear the balance at any time.

## If a payment is late

1. We send reminders by text message, WhatsApp and email before each payment is due, on the day, and if it is late.
2. If a payment is late, a short notice with a Pay now link appears on your website.
3. If it is still unpaid **7 days** after the due date, your website, its admin area and any app that uses it are paused, and visitors see a "temporarily paused" page.
4. As soon as the late amount is paid, everything comes back online, usually within minutes.

A pause never deletes or changes your content, your customers' data or your orders. Everything is kept safe. If you are going to be late, contact us before the due date: we can agree an extension in writing, and nothing is paused during an agreed extension.

## Following your plan

Clients with an account can see their milestones, invoices, payments and outstanding balance in the [client portal](/portal).

## Maintenance

After handover, ongoing maintenance can be added as a separate agreement. Its scope and price are set out in writing.

## Questions

[Get an instant estimate](/start-a-project/estimate), [start a project](/start-a-project) or contact us to discuss a payment plan that suits your budget.`;

export async function getLegal(key: LegalKey) {
  try {
    const row = await db.setting.findUnique({ where: { key: `legal:${key}` } });
    const v = row?.value as { body?: string; updatedAt?: string } | undefined;
    return { body: v?.body || LEGAL_DEFAULTS[key], updatedAt: row?.updatedAt ?? null };
  } catch {
    return { body: LEGAL_DEFAULTS[key], updatedAt: null };
  }
}
