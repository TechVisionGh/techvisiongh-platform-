# Security controls

| Threat | Control | Where |
| --- | --- | --- |
| SQL injection | All queries through Prisma (parameterised); no raw SQL | `src/lib/db.ts` |
| Cross-site scripting | React escaping; Markdown sanitised with an allowlist; nonce-based Content-Security-Policy with `strict-dynamic`; JSON-LD escaped | `content.ts`, `middleware.ts`, `JsonLd.tsx` |
| Cross-site request forgery | Server Actions reject cross-origin requests; session cookie `SameSite=Lax`, `HttpOnly`, `Secure` | Next.js, `auth.ts` |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` | `middleware.ts`, `next.config.ts` |
| Broken access control, IDOR | Role checks in every dashboard page and action; portal queries filter by the signed-in client's id | `auth.ts`, `portal/` |
| Privilege escalation, mass assignment | Only declared fields are read from forms; roles set only by administrators | `lib/admin/form.ts`, `actions.ts` |
| Authentication bypass, session hijacking | Random 256-bit session tokens stored only as SHA-256 hashes; 12-hour expiry; sign-out deletes the session | `auth.ts` |
| Credential stuffing, brute force | bcrypt (cost 12); 5 failures lock the account for 15 minutes; per-address rate limits; constant-time response for unknown emails | `auth.ts`, `security.ts` |
| Stolen passwords | Mandatory TOTP two-step sign-in for administrators and editors | `totp.ts`, `/admin/mfa` |
| Malicious uploads | Max 3 files of 5 MB; type confirmed by file signature; random stored names; stored outside the web root; served only to staff as attachments | `uploads.ts`, `/api/admin/attachment` |
| Path traversal | Stored names must match a strict pattern | `uploadPath()` |
| SSRF | The only server-side fetch goes to `api.github.com` with a validated `owner/name` | `github.ts` |
| Open redirect | Downloads redirect only to GitHub; site redirects only to local paths | `api/download`, `[...legacy]` |
| API abuse, spam, denial of service | Database-backed rate limits on forms, sign-in, analytics; honeypot field on public forms | `security.ts`, `Field.tsx` |
| Sensitive information disclosure | Secrets only in environment variables; `.env` ignored by git; no `X-Powered-By`; admin and portal marked `noindex, no-store` | `.gitignore`, `next.config.ts` |
| CSV injection | Exported cells beginning with `= + - @` are neutralised | `api/admin/export` |
| Supply chain | Few dependencies; lockfile committed; `npm audit` monthly; Dependabot | `package-lock.json` |
| Audit | Sign-ins, failed sign-ins, changes, exports, deletions logged; log not editable in the dashboard | `audit.ts` |

## Privacy (Ghana Data Protection Act, 2012, Act 843)

- Analytics stores path, device class and speed metrics only; no IP addresses; Do Not Track and Global Privacy Control respected.
- No advertising or tracking cookies; one essential session cookie for signed-in users.
- Rate-limit keys use an HMAC of the address, never the address itself.
- Retention control for old enquiries in the dashboard.
- **To do by the business**: register with the Data Protection Commission if required for your
  processing, and have the privacy policy reviewed by a qualified adviser.

## Known limitations

- The Content-Security-Policy allows inline styles (`style-src 'unsafe-inline'`) because the
  framework injects some; scripts are nonce-only.
- Rate limits are per network address; many users behind one mobile carrier address share a limit.
- Sessions are not bound to IP addresses, so that mobile users changing networks stay signed in.


## Two-step sign-in by email (18 December 2026)

Staff sign in with a password, then a 6-digit code emailed to the account's own address. Codes are random, bound to the session, stored only as an HMAC, valid for 10 minutes, single use, replaced by any newer code, limited to one send a minute and 6 sends per 15 minutes, and refused after 5 wrong attempts. The authenticator-app option was removed at the owner's request.

Mail is sent through Gmail SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` in the hosting settings). The Gmail app password can be held in `SMTP_PASS` or pasted in Dashboard → Settings → Email sending, where it is stored encrypted with AES-256-GCM (key derived from `AUTH_SECRET`) and never displayed. While email is not working, a staff member who has passed the password step may paste it on the two-step page so the first sign-in can finish; codes still go only to the account's own address. Rotating `AUTH_SECRET` makes the stored password unreadable: paste it again.
