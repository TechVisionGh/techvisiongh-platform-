# PayLock: setup and running

PayLock pauses client websites when an instalment is late and unpauses them as soon as it is paid.
Companies read the public guide at `/paylock-guide`. This file is for Tech Vision GH.

## 1. Go live

1. Merge `feature/paylock` into `main`. The build runs `prisma migrate deploy`, which creates the PayLock tables.
2. In hPanel, Node.js, Environment variables, add (paste them yourself; never commit them):

| Variable | What |
|---|---|
| `BRIDGE_SERVICE_ID`, `BRIDGE_CLIENT_KEY`, `BRIDGE_SECRET_KEY` | Tech Vision GH's Bridge account, for managed projects |
| `PAYLOCK_CRON_SECRET` | Optional; the daily job works without it (see section 2) |
| `MOOLRE_VAS_KEY` | Moolre SMS key (the same provider as Netwave Store) |
| `PAYLOCK_SMS_SENDER` | Sender name approved by Moolre, up to 11 letters, e.g. `TechVision` |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE` | Optional, see section 3 |
| `PAYLOCK_TEST_MODE` | Must be `false` or missing on the live site |

3. In Bridge, set the callback address to `https://techvisiongh.com/api/paylock/webhook/bridge`.
4. In Admin, PayLock: add **Tech Vision GH** as a company on the **Managed** plan, for your own projects.

## 2. Daily job (Hostinger cron)

Admin, PayLock, Reminders shows the exact command (its password is worked out from AUTH_SECRET, so nothing
extra needs setting; PAYLOCK_CRON_SECRET of 32+ characters overrides it). In hPanel: Advanced, Cron Jobs,
Custom, paste the command, run once a day, save. The job runs at most once every 5 minutes, whoever calls it.
The admin page shows when it last ran.

Clients get a reminder 3 days before, on the day, while late, and when the website pauses.
Companies on their own gateway get one a week before their fee, on the day, and when their service pauses.
Each reminder goes once per channel; a failed send is tried again on the next run. You can also press
**Send due reminders now** in Admin, PayLock. Messages are sent from Tech Vision GH's SMS and WhatsApp accounts,
so they count against your Moolre and Meta balances, including for companies on their own gateway.

## 3. WhatsApp (optional)

WhatsApp only lets businesses start a conversation with an approved template.

1. Set up the WhatsApp Business Platform in Meta Business Manager with a phone number.
2. Create a **Utility** template named `paylock_reminder`, language English, with this body:

   `Hello {{1}}, your payment for {{2}} of {{3}} is due {{4}}. You can pay here: {{5}}`

   PayLock fills: 1 client name, 2 website, 3 amount, 4 when ("on 20 December", "today", "since 15 December"
   or "and the website is paused"), 5 the payment page.
3. When Meta approves it, add `WHATSAPP_TOKEN` (a permanent system user token), `WHATSAPP_PHONE_ID` and
   `WHATSAPP_TEMPLATE=paylock_reminder` in hPanel.

## 4. Companies sign themselves up

Companies apply at `/paylock-apply`, confirm their email with a code, and pay their first month online into
Tech Vision GH's Bridge account; their account opens straight away. They renew from their dashboard, create
their own API key and webhook secret, and read `/paylock-developers`. This needs mail (SMTP) and the Bridge keys.
Set the monthly fee for new companies in Admin, PayLock (default GHS 100). Switch off a company that misuses it on
its page in Admin; its clients' websites are never locked by that.

### Code removed from a website

The daily job also visits each watched website (one whose code has run at least once and still owes money).
If the code is gone, the company and NOTIFY_EMAIL get a text and an email, the website shows "Code removed" in
both dashboards and on the admin home, and the company's API changes are paused (status 423) until it is back.

## 4b. Adding a company yourself

1. Admin, Users and permissions: create a **Client** account for the company.
2. Admin, PayLock, Add a company: plan **Own gateway**, with the monthly fee.
3. Open the company: record the first fee, link their account. Issue an API key only if they ask for one.
4. Send them the guide: `https://techvisiongh.com/paylock-guide`. They add their own gateway keys in their dashboard.

Each month, record the fee when they pay (Admin, PayLock, the company, Record a monthly fee).

## 5. Command line (optional)

`npx tsx scripts/paylock-admin.ts list | add-company | new-key | record-fee` does the same as the admin pages.
`npx tsx scripts/paylock-demo.ts <domain> <ok|warn|locked>` creates a demo website for testing.

## 6. Safety rules in the code

- Payments are confirmed only by asking Bridge or Paystack; callbacks are signature checked with the paying company's keys.
- Amounts come from the plan, never from a form. Each transaction reference is used once.
- Company gateway keys are AES-256-GCM encrypted; API keys are stored only as SHA-256 hashes.
- The status check answers only the website's own domain; unknown keys and paused companies never lock a site.
- Unit tests: `npm test` (tests/unit/paylock*.test.ts).
