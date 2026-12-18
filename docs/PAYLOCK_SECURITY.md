# PayLock security

What protects PayLock, what is left to the owner, and the limits no software can remove. Reviewed 18 December 2026.

## Money

- A payment counts only after Bridge or Paystack confirms it when we ask, for at least the amount in our records.
  Callbacks only tell us when to ask. Each reference is used once; applying a payment is a database transaction.
- Amounts always come from the plan or the company's fee, never from a form or the address bar.
- Test payments are impossible in a production build, whatever PAYLOCK_TEST_MODE says.
- Callbacks are signature checked with the paying company's own keys (Bridge HMAC with a 5 minute window,
  Paystack HMAC-SHA512) and limited to 300 an hour per address.

## Company accounts (they decide where clients' money goes)

- An emailed code at every sign-in, on top of the password. Pages and actions stay closed until it is entered.
- Changing payment keys or creating an API key asks for the password again.
- An email goes to the company for every sign-in, payment key change, API key and notification address change.
- Gateway keys and webhook secrets are encrypted with AES-256-GCM; API keys are stored only as SHA-256 hashes
  and are shown once. A company cannot read another company's websites (every query includes its own id).
- Sign-up: email confirmed with a code before payment; account and company created together or not at all;
  30 tries and 5 finished applications an hour per address; a hidden field catches simple bots.

## The API

- Bearer API keys (192 bits). 20 wrong keys in an hour from one address blocks that address for the hour.
- 402 when the fee has lapsed, 403 when switched off, 423 (changes only) while a client's code is removed.
- No cookies, so it cannot be used for cross-site request forgery.

## Client websites

- The status check answers only the website's own domain; unknown keys, lapsed or switched-off companies never
  lock a site; if PayLock is unreachable the site stays online.
- The public payment link shows only what is due. The full plan needs a private link (HMAC of the site key with
  AUTH_SECRET) that goes only into reminders, dashboards and the client portal.
- Requests to company-supplied addresses (client websites, webhooks) are https only, refuse private, local and
  cloud metadata addresses at the moment of connecting (including bare IP addresses and after redirects),
  and are limited in size and time. The daily check looks like an ordinary browser so a site cannot hide the code
  from it alone.

## The platform

- Security headers: a strict Content-Security-Policy with a fresh nonce on every page, HSTS for two years,
  framing refused, no content sniffing, a strict referrer policy and permissions policy.
- Staff sign in with a password and an emailed code; staff pages require it. Every sensitive action is in the audit log.
- npm audit: 0 known vulnerabilities on 18 December 2026.
- The domain refuses all email sent in its name (SPF -all, DMARC p=reject, null MX), so it cannot be spoofed.

## Limits no software can remove

- Whoever controls a website's files can delete the PayLock code or hide its notice. PayLock notices and alerts;
  the real protection is keeping the hosting and domain in your account until the client has paid, and the contract.
- If AUTH_SECRET and the database leak together, encrypted keys can be read. Keep AUTH_SECRET only in hPanel.
- A stolen email inbox plus password defeats the emailed code. Encourage companies to protect their email.

## Owner checklist

1. Two-step sign-in on Hostinger, GitHub, Bridge, Paystack, Moolre, Meta and the Gmail account used for mail.
2. Long unique passwords, kept in a password manager. Never paste secrets into chats or documents.
3. Keep AUTH_SECRET, DATABASE_URL and gateway keys only in hPanel environment variables.
4. Hostinger backups on; check that you can restore one.
5. Read the PayLock and audit pages in Admin weekly; act on "code removed" and failed payments.
6. Only merge to `main` after the tests pass: every push to `main` goes live.
