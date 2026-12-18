import { SITE_URL } from "@/lib/site";

/** The PayLock guide for companies, in Markdown. Plain words; code only where a developer needs it. */
export function paylockGuide() {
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

- **Managed by Tech Vision GH.** We build the website and run PayLock for it. Your instalments are paid to Tech Vision GH.
- **Your own gateway.** For companies that build their own websites. Your clients pay straight into your own Bridge or Paystack account; we never hold your money. You pay Tech Vision GH a fixed monthly fee to use PayLock.

If your monthly fee is not paid within 5 days of the renewal date, your dashboard and API pause until it is paid. **Your clients' websites are never paused because of your fee.** They stay online, and no reminders go to your clients while your service is paused.

## Getting started

1. Contact Tech Vision GH. We create your company and a client portal account for you.
2. Sign in at [${B}/portal](${B}/portal) and open **PayLock**.
3. Own gateway only: under **Your payment gateway**, enter your keys and your password. Keys are stored encrypted and are never shown again.
   - **Bridge:** your service ID, client key and secret key.
   - **Paystack:** your secret key, which starts with sk_live_. Find it in Paystack under Settings, API Keys and Webhooks.
4. In your gateway's settings, set the callback or webhook address:
   - Bridge: \`${B}/api/paylock/webhook/bridge\`
   - Paystack: \`${B}/api/paylock/webhook/paystack\`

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

## Day to day

- **Agreed extension:** open the website, set Lock mode to **Keep online**. Set it back to **Follow the payment plan** later.
- **Cash or bank transfer:** use **Record a payment received another way**. It clears the oldest unpaid instalments; a part payment is kept until it covers the next one.
- **Client payment page:** each website has its own page where the client can see the plan and pay. Send them the link any time.

## For developers: the API

Only needed if your own systems add websites or read their status. Create a key under **API key** in your dashboard. It is shown once. Keep it on your server, never in a website or app. Creating a new key stops the old one.

Send it with every request:

\`\`\`
Authorization: Bearer plk_live_...
\`\`\`

Every address below starts with \`${B}\`.

| Request | What it does |
|---|---|
| GET /api/paylock/v1/account | Your plan, fee, paid-up date and whether your gateway is connected |
| GET /api/paylock/v1/sites | All your websites with their status |
| POST /api/paylock/v1/sites | Add a website and its plan |
| GET /api/paylock/v1/sites/{siteKey} | One website |
| PATCH /api/paylock/v1/sites/{siteKey} | Change lock mode, days or client contact |
| POST /api/paylock/v1/sites/{siteKey}/payments | Record cash or a bank transfer |
| PUT /api/paylock/v1/gateway | Save your Bridge or Paystack keys |

Adding a website:

\`\`\`
POST /api/paylock/v1/sites
{
  "name": "Kofi Shop website",
  "domain": "kofishop.com",
  "client": { "name": "Kofi Shop", "email": "kofi@example.com", "phone": "0244123456" },
  "graceDays": 7,
  "instalments": [
    { "label": "Deposit", "amount": 3000, "dueAt": "2027-01-05", "paid": true },
    { "label": "Month 2", "amount": 1500, "dueAt": "2027-02-05" }
  ]
}
\`\`\`

The answer includes the website's status, its payment page and the code line to paste. Lock mode values are AUTO, FORCE_UNLOCK and FORCE_LOCK. Amounts are in Ghana cedis.

Answers: 401 means the key is wrong, 402 means your monthly fee has lapsed, 404 means the website is not in your account, 429 means too many requests.

## Rules that protect your clients

- A payment counts only after PayLock checks it directly with Bridge or Paystack.
- The amount to pay always comes from the plan, never from what is typed in a form.
- Clients' websites are never deleted or changed; PayLock only covers them while a payment is late.
- Each reminder is sent once. No reminders go out during an agreed extension.

## Help

Contact Tech Vision GH through the [contact page](/contact) or your client portal.`;
}
