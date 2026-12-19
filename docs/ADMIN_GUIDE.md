# Administrator guide

Every dashboard task works with the keyboard and a screen reader. Pages use one heading level 1,
a "Dashboard" navigation landmark and a main landmark; forms announce errors in a summary that
receives focus, with links to each field. No task needs drag and drop.

## Signing in

1. Go to `/admin`. Enter your email and password.
2. Enter the 6-digit code from your authenticator app. On first sign-in you set the app up: the
   setup key is printed as text (groups of four characters) so you do not need to scan a QR code.
3. Five wrong passwords lock the account for 15 minutes.

## Content

Dashboard > Content lists each type: business profiles, projects, services, software products,
releases, articles (including courses and research), testimonials and redirects.

- **Add**: open the type and choose "Add". Required fields are marked; others say "optional".
- **Lists** (technologies, features, deliverables): one item per line.
- **Capabilities**: one per line as `label | live` (or `in-development`, `planned`).
- **Screenshots**: one per line as `image address | description`. Every image needs a description.
- **Markdown**: `## Heading`, `- list item`, `[link text](/path)`.
- **Draft, preview, publish, schedule, archive**: projects and products use the Published box.
  Articles use Status: Draft, Scheduled (with a publish date and time in GMT), Published or Archived.
  While signed in, the "Preview" link shows unpublished items with a warning banner.
- **Revision history**: every save keeps the previous version. Choose "Restore" next to a date.
- **Delete** (administrators only): a copy is kept. Restore from Backups > Deleted items.

### Rules the system enforces

- A client project cannot be published until "Client has approved publication" is ticked.
- A testimonial cannot be published until "Confirmed with the person" is ticked.
- Release files must be on github.com.

## Software releases

Dashboard > Integrations > "Check for new releases now" reads public GitHub releases. New ones
appear under "Waiting for approval". Open one, check the notes and tick "Published (approved)".
To withdraw a release, tick "Withdrawn": it disappears and its download link stops working.

## Enquiries and the client portal

1. Dashboard > Project enquiries lists requests with reference numbers. Filter by status.
2. Open one to read it, download attachments, and set status, quotation and milestones
   (`title | pending`, `in-progress` or `done`).
3. To give the client portal access: Users > Create an account with role Client, then enter
   their email in "Client portal account email" on the enquiry. They see only enquiries linked to them.
4. "Internal notes" are never shown to clients. "Message shown to the client" is.
5. Retention: administrators can delete enquiries older than 24 months that never became projects.

## Settings (administrators)

Contact details, social links, home page headline, currencies, the founder profile (with on/off
switches for education, music, Dr. Ancient publications and the CV) and all policy pages.

## SEO health

Lists missing or long search titles and descriptions, duplicate titles, images without
descriptions, videos without transcripts and broken internal links, each with a suggestion and
a link to the item.

## Analytics

Page views, devices, enquiries, form conversion, downloads started on this site, and real-user
Core Web Vitals at the 75th percentile against their targets. No personal data is collected.

## Users and audit log (administrators)

Roles: Administrator (everything), Editor (content and enquiries, no deleting or users), Client
(portal only). "Reset two-step sign-in" helps a colleague who lost their phone. The audit log
records sign-ins, changes, exports and deletions.

## Starting prices, testimonials and free accessibility checks (December 2026)

- **Starting prices.** In Dashboard > Services, open a service and fill the Price group. "Starting price" is a whole number, for example 1500, and shows as "From GHS 1,500" on the home page, the services list and the service page. Leave it empty and no price is shown.
- **Testimonials.** Clients can send their words at /share-your-experience. Each one arrives in Dashboard > Testimonials, unverified and unpublished, and you get an email. Confirm it with the person, then tick Verified and Published. Published testimonials appear on the home page, and on a case study when "Related project" holds that project's web address name, for example netwave-store. If none are published, the section stays hidden.
- **Free accessibility checks.** Requests from /free-accessibility-check arrive in Dashboard > Enquiries with the project type "Free accessibility check" and the website address. The page promises a short written summary within five working days.
- **Book a call.** The "Book a free 15 minute call" buttons open WhatsApp with a ready message, using the WhatsApp number in Settings.
