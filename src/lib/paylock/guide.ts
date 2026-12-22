import { SITE_URL } from "@/lib/site";

/** The PayLock guide for companies, in Markdown. Plain words; code only where a developer needs it. */
export function paylockGuide(monthlyFee: number) {
  const fee = `GHS ${monthlyFee.toLocaleString("en-GH")}`;
  const B = SITE_URL;
  return `PayLock lets your clients pay for a website in instalments, and pauses the website when a payment is late. It comes back online by itself as soon as they pay. Nothing on the website is ever deleted.

## How it works

1. You add the client's website and its payment plan in your PayLock dashboard.
2. You paste one line of code into the website.
3. Your client gets reminders by text message, WhatsApp and email before each payment, on the day, and if it is late.
4. If a payment is late, a polite notice appears at the top of the website with a Pay now link.
5. If it is still not paid after the days you chose (7 by default), the website shows a "temporarily paused" page with a Pay now button.
6. When the client pays by Mobile Money or card, the website comes back on its next page load.

## Plans

- **Managed by Tech Vision GH.** We build the website and run PayLock for it. Your instalments are paid to Tech Vision GH, and there is no separate PayLock fee: the plan's terms are in your quotation and on the [instalments page](/instalments).
- **Your own gateway.** For companies that build their own websites. Your clients pay straight into your own Bridge or Paystack account; we never hold your money. You pay Tech Vision GH a fixed monthly fee to use PayLock, currently **${fee} a month** for all your client websites.

If your monthly fee is not paid within 5 days of the renewal date, your dashboard and API pause until it is paid. **Your clients' websites are never paused because of your fee.** They stay online, and no reminders go to your clients while your service is paused.

## Getting started

1. [Apply online](/paylock-apply): your company's name, your details and a password.
2. Confirm your email with the code we send.
3. Pay the first month by Mobile Money or card. Your account opens straight away.
4. In the client portal, open **PayLock** and follow **Getting started**: connect your Bridge or Paystack account (keys are stored encrypted and never shown again), and if your own systems will use PayLock, create your API key and notification address.
5. In your gateway's settings, set the callback or webhook address:
   - Bridge: \`${B}/api/paylock/webhook/bridge\`
   - Paystack: \`${B}/api/paylock/webhook/paystack\`

Renew from the same page each month, or pay several months ahead. We send a reminder a week before.

## Adding a client website

Under **Add a client website**, enter the website's name, its address (for example kofishop.com) and the client's details. Then choose the plan:

- **Work it out from a total:** enter the total price, the deposit percentage and the number of monthly payments. PayLock sets the amounts and dates.
- **Type each instalment:** one per line, as name, amount, date. Add the word paid if it is already paid. For example:

\`\`\`
Deposit, 2400, 2027-01-05, paid
Month 2, 1200, 2027-02-05
Month 3, 1200, 2027-03-05
\`\`\`

Add the client's phone number so they get text and WhatsApp reminders.

## Putting the code on the website

Open the website in your dashboard and copy the line under **Code for the website**. It looks like this:

\`\`\`
<script src="${B}/api/paylock/lock.js" data-key="pl_..." defer></script>
\`\`\`

Paste it into every page, just before the closing head tag. On WordPress, use a header and footer code plugin. The code only works on the website address you entered, and if PayLock cannot be reached, the website stays online.

**Important:** a client who controls the website's files could remove the code. Keep the hosting and domain in your company's account until the website is fully paid, and say so in your contract.

## What the code can and cannot do

The line of code runs in the visitor's browser. That makes it quick to add to any website, but it has limits you should know:

- It covers the pages people see. It does not stop someone using the website's server directly, such as its API, and it does not cover a mobile app.
- Someone who turns off JavaScript in their browser, or blocks the PayLock address, will not see the pause page.

For websites you host yourself, add a **server-side check** as well (below). The website's own server then asks PayLock before it answers, so nothing reaches a visitor, the admin area, the API or an app while a site is paused.

## Server-side check

Your website's server reads the site's state with your API key and caches the answer for a minute:

1. Call \`GET ${B}/api/paylock/v1/sites/{siteKey}\` with your API key (see **Server-side check** in the [developer documentation](/paylock-developers)).
2. If \`state\` is \`locked\`, answer every request with your paused page and a link to \`payUrl\`, and answer API requests with status 402.
3. If PayLock cannot be reached, keep using the last answer for up to 72 hours, then let the website run. A paying client is never paused by an outage.

Keep the API key on the server only, never in the website's pages or an app.

## Day to day

- **Agreed extension:** open the website, set Lock mode to **Keep online**. Set it back to **Follow the payment plan** later.
- **Cash or bank transfer:** use **Record a payment received another way**. It clears the oldest unpaid instalments; a part payment is kept until it covers the next one.
- **Client payment page:** each website has its own page where the client can see the plan and pay. Send them the link any time.

## If the code is removed

Nobody can stop the owner of a website deleting a line of code, so PayLock watches instead. Once the code has run on a website, PayLock checks it every day while money is owed. If it is gone, you and Tech Vision GH get a text and an email, and changes through your API pause until it is back. Keep the hosting and domain in your company's account until the website is fully paid.

## For developers

The API, notifications to your own system (webhooks) and how to check their signatures are in the [developer documentation](/paylock-developers).

## Rules that protect your clients

- A payment counts only after PayLock checks it directly with Bridge or Paystack.
- The amount to pay always comes from the plan, never from what is typed in a form.
- Clients' websites are never deleted or changed; PayLock only covers them while a payment is late.
- Each reminder is sent once. No reminders go out during an agreed extension.

## Help

Contact Tech Vision GH through the [contact page](/contact) or your client portal.`;
}
