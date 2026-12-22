import { SITE_URL } from "@/lib/site";

/** Developer documentation for companies connecting their systems to PayLock (Markdown). */
export function paylockDevDocs() {
  const B = SITE_URL;
  return `This page is for developers at companies using PayLock. You only need the API if your own systems will add client websites or read their status; everything can also be done in the PayLock dashboard. To get an account, [apply online](/paylock-apply).

## Quick start

1. [Apply](/paylock-apply), confirm your email and pay the first month. Your account opens straight away.
2. In the client portal, open **PayLock**. Under **API key**, create your key. It is shown once: store it on your server.
3. Under **Notifications to your system**, set your webhook address. Your webhook secret is shown once.
4. Add a client website (below), then paste the code line it returns into the website.

Every address below starts with \`${B}\`. All requests and answers are JSON. Amounts are in Ghana cedis. Dates are \`YYYY-MM-DD\` in requests and ISO 8601 in answers.

## Authentication

Send your API key in the Authorization header of every request:

\`\`\`
Authorization: Bearer plk_live_...
\`\`\`

- Keep the key on your server. Never put it in a website, an app or a public repository.
- Creating a new key in the dashboard stops the old one at once.
- We store only a scrambled form of the key, so we cannot show it to you again.

## Answers and errors

| Status | Meaning |
|---|---|
| 200, 201 | Done |
| 400 | Something in the request is missing or wrong; \`details\` names each field |
| 401 | The API key is missing or not valid |
| 402 | Your monthly fee has lapsed; your clients' websites stay online |
| 403 | Your account was switched off by Tech Vision GH |
| 404 | No website with that key in your account |
| 409 | Not allowed for your plan |
| 423 | The PayLock code was removed from one of your clients' websites; changes are paused until it is back, reading still works |
| 429 | Too many requests; wait and try again |

Errors look like \`{ "error": "plain English message", "details": { "field": ["problem"] } }\`.

## Account

\`GET /api/paylock/v1/account\`

\`\`\`
{ "name": "Acme Web", "plan": "OWN_GATEWAY", "gateway": "paystack", "gatewayConnected": true,
  "monthlyFee": 100, "feeCurrency": "GHS", "paidUntil": "2027-01-18T15:00:00.000Z", "apiKeyEndsWith": "hed3QE" }
\`\`\`

## Client websites

### List

\`GET /api/paylock/v1/sites\` returns \`{ "sites": [ site, ... ] }\`.

### Add a website and its plan

\`POST /api/paylock/v1/sites\`

\`\`\`
{
  "name": "Kofi Shop website",
  "domain": "kofishop.com",
  "client": { "name": "Kofi Shop", "email": "kofi@example.com", "phone": "0244123456" },
  "graceDays": 7,
  "warnDays": 0,
  "instalments": [
    { "label": "Deposit", "amount": 3000, "dueAt": "2027-01-05", "paid": true },
    { "label": "Month 2", "amount": 1500, "dueAt": "2027-02-05" },
    { "label": "Month 3", "amount": 1500, "dueAt": "2027-03-05" }
  ]
}
\`\`\`

- \`domain\`: the bare domain the website uses. PayLock answers only that domain and its subdomains.
- \`graceDays\`: days a payment can be late before the website pauses (1 to 60, default 7).
- \`warnDays\`: days late before the notice appears (0 to 30, default 0, which means the day after the due date).
- The client's email is needed if your gateway is Paystack. Their phone number gets text and WhatsApp reminders.

The answer is \`{ "site": site }\` with status 201.

### A site

\`\`\`
{
  "siteKey": "pl_4fc610ac10357630e627a6c3",
  "name": "Kofi Shop website", "domain": "kofishop.com",
  "client": { "name": "Kofi Shop", "email": "kofi@example.com", "phone": "0244123456" },
  "currency": "GHS", "warnDays": 0, "graceDays": 7, "override": "AUTO",
  "state": "warn", "overdueAmount": 1500, "balance": 3000, "locksAt": "2027-02-12T00:00:00.000Z",
  "instalments": [ { "id": "...", "label": "Month 2", "amount": 1500, "dueAt": "...", "paidAt": null } ],
  "snippet": "<script src=\\"${B}/api/paylock/lock.js\\" data-key=\\"pl_...\\" defer></script>",
  "payUrl": "${B}/pay/pl_4fc610ac10357630e627a6c3"
}
\`\`\`

\`state\` is \`ok\` (online), \`warn\` (late, notice showing) or \`locked\` (paused).

### Read one

\`GET /api/paylock/v1/sites/{siteKey}\`

### Change settings

\`PATCH /api/paylock/v1/sites/{siteKey}\` with any of:

\`\`\`
{ "override": "FORCE_UNLOCK", "graceDays": 10, "warnDays": 2, "client": { "email": "new@example.com", "phone": "0501234567" } }
\`\`\`

\`override\`: \`AUTO\` follows the plan, \`FORCE_UNLOCK\` keeps the website online (an agreed extension; reminders stop too), \`FORCE_LOCK\` pauses it now.

### Record money received another way

\`POST /api/paylock/v1/sites/{siteKey}/payments\` with \`{ "amount": 1500 }\` for cash or a bank transfer. It clears the oldest unpaid instalments; a part payment is kept until it covers the next one.

### Connect your payment account

\`PUT /api/paylock/v1/gateway\` with either

\`\`\`
{ "provider": "bridge", "serviceId": 1234, "clientKey": "...", "secret": "..." }
{ "provider": "paystack", "secretKey": "sk_live_..." }
\`\`\`

Keys are stored encrypted and never returned. Set your gateway's callback address to \`${B}/api/paylock/webhook/bridge\` or \`${B}/api/paylock/webhook/paystack\`.

## The code on the website

\`\`\`
<script src="${B}/api/paylock/lock.js" data-key="pl_..." defer></script>
\`\`\`

Put it on every page, just before the closing head tag. It works only on the website's own domain, and if PayLock cannot be reached the website stays online.

**Removal is noticed.** Each time the website loads, the code checks in. PayLock starts watching a website after the code first runs there, and visits it daily. If the code is gone while money is still owed, you and Tech Vision GH get a text and an email, your system gets a \`site.code_missing\` notification, and changes through your API are paused (status 423) until the code is back.

## Server-side check

The code above runs in the visitor's browser, so it cannot protect a website's API, admin area or a mobile app, and a visitor who blocks scripts will not see the pause. For websites you host, also check the state on the website's own server, before it answers any request.

1. Read the site with \`GET /api/paylock/v1/sites/{siteKey}\` and your API key, from the server only.
2. Cache the answer for about a minute, so one visit does not mean one call.
3. When \`state\` is \`locked\`, answer pages with your paused page (status 503, with a link to \`payUrl\`) and API calls with status 402. Leave the routes your client needs to pay, if any, open.
4. If PayLock cannot be reached, keep using the last answer for up to 72 hours, then let the website run.

Node.js (Express) example:

\`\`\`
const KEY = process.env.PAYLOCK_API_KEY, SITE = process.env.PAYLOCK_SITE_KEY;
let last = { state: "ok", at: 0, checked: 0 };
async function paylockState() {
  if (Date.now() - last.checked < 60_000) return last;
  try {
    const r = await fetch("${B}/api/paylock/v1/sites/" + SITE, { headers: { Authorization: "Bearer " + KEY }, signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(String(r.status));
    const { site } = await r.json();
    last = { state: site.state, payUrl: site.payUrl, at: Date.now(), checked: Date.now() };
  } catch {
    last.checked = Date.now();
    if (Date.now() - last.at > 72 * 3600_000) last.state = "ok"; // never lock on a long outage
  }
  return last;
}
app.use(async (req, res, next) => {
  const s = await paylockState();
  if (s.state !== "locked") return next();
  if (req.path.startsWith("/api/")) return res.status(402).json({ error: "This service is paused until a payment is made." });
  res.status(503).set("Retry-After", "3600").send(pausedPage(s.payUrl));
});
\`\`\`

Keep \`PAYLOCK_API_KEY\` in the server's environment variables. Never put it in the website's pages, a mobile app or a repository.

## Webhooks

Set your address in the dashboard under **Notifications to your system**. PayLock sends a POST with a JSON body:

\`\`\`
{ "type": "payment.succeeded", "created": "2027-02-06T09:12:00.000Z",
  "data": { "siteKey": "pl_...", "reference": "PL-...", "amount": 1500, "currency": "GHS", "method": "paystack", "state": "ok", "balance": 1500 } }
\`\`\`

| Type | When | Data |
|---|---|---|
| payment.succeeded | A client's payment is confirmed | siteKey, reference, amount, currency, method, state, balance |
| site.state_changed | A website goes from online to late, paused, or back (checked daily) | siteKey, from, to, overdueAmount |
| site.code_missing | The daily check cannot find the code on the website | siteKey, domain, balance |
| site.code_restored | The code is back | siteKey, domain |
| test | You asked for a test from the dashboard | message |

Answer with any 2xx status within 10 seconds. Redirects are not followed. Only public https addresses are used.

### Check the signature

Every notification has a header:

\`\`\`
X-PayLock-Signature: t=1798362720,v1=5f2c...
\`\`\`

\`v1\` is the HMAC-SHA256, in hex, of the text \`t\`, a full stop, and the raw request body, using your webhook secret. Check it before trusting a notification, and refuse ones more than 5 minutes old.

Node.js:

\`\`\`
const crypto = require("crypto");
function paylockSignatureOk(rawBody, header, secret) {
  const m = /t=(\\d+),v1=([a-f0-9]{64})/.exec(header || "");
  if (!m || Math.abs(Date.now() / 1000 - Number(m[1])) > 300) return false;
  const want = crypto.createHmac("sha256", secret).update(m[1] + "." + rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2]));
}
\`\`\`

PHP:

\`\`\`
function paylock_signature_ok($rawBody, $header, $secret) {
  if (!preg_match('/t=(\\d+),v1=([a-f0-9]{64})/', $header ?? '', $m)) return false;
  if (abs(time() - (int)$m[1]) > 300) return false;
  return hash_equals(hash_hmac('sha256', $m[1] . '.' . $rawBody, $secret), $m[2]);
}
\`\`\`

Use the raw body exactly as received, before any JSON parsing.

## Good practice

- Treat a webhook as a hint and read the site with the API if you need the exact state.
- Notifications can arrive more than once; use \`reference\` or \`siteKey\` to ignore repeats.
- Keep the hosting and domain in your company's account until a client has paid in full.

## Help

Questions about the API: [contact Tech Vision GH](/contact).`;
}
