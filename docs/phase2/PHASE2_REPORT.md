# Phase 2 report: Tech Vision GH Digital Solution platform

Staging: https://triumphant-antiquewhite-mule-15.hostingersite.com (search engines blocked by design)
Deployed: 18 December 2026, build `01a2879b`, archive `tvgh-deploy-6.zip`
Source commit: "Phase 2: redesign, real product screens, product centre, directory, search, portal finance and support, media library, lessons"

The Phase 1 backend, database, content and every existing route were kept. Phase 2 adds to the same Next.js and MySQL platform through one new migration (`20261218050042_phase2`) and a run-once content seed (`seed:v2`).

---

## 1. Problems found

| Area | Problem in the Phase 1 site |
|---|---|
| Visual design | Cream background, serif headings, heavy grid lines and very large headings made it look like a template rather than a technology company. |
| Hero | It was text only. Visitors saw no actual product. |
| Products | Products had no logos, screenshots or galleries. Downloads showed no file name, size or OS support near the button. |
| Kasa page | The page did not explain the difference between a pre-release and a release. Its installation advice did not cover checking the checksum. |
| Releases | New GitHub releases needed manual entry. Nothing showed whether an add-on was also in the official NVDA Add-on Store. |
| Case studies | Most case studies only listed features. None set out the problem, requirements or design decisions. |
| Founder | The founder page used a short name, had no education section and kept the professional journey and the Dr. Ancient persona together. |
| Learning centre | Empty categories were shown. There was no way to group guides into lessons. |
| Accessibility | Focus was not moved after client-side navigation. Changing filters gave no announcement. Wide tables overflowed on phones. Status was shown by colour and text with no label. Download links used the same text for each version. |
| Enquiries | There was only one long form. A draft could not be saved, and the site had no page about paying in instalments. |
| Client portal | The portal showed status only. There were no invoices, balances, documents, messages or support requests. |
| Search and SEO | There was no site search. Every page shared one social image, and staging could be indexed by search engines. |
| Admin | There was no media library and no way to keep a project confidential. |

## 2. Corrections made

- **Design:**
  - Navy and graphite sections with royal blue (#2347e8) and cyan accents.
  - Fonts: Space Grotesk for headings and Schibsted Grotesk for body text. Headings are smaller.
  - Each dark section re-maps the colour tokens, so text keeps AA contrast on both themes.
- **Hero:**
  - The headline "Building Technology Without Boundaries." is kept, in a compact layout.
  - Beside it are real screenshots of Netwave Store, Netwave Solution and Gig Connect, plus chips for the current Kasa and Chat Media Access versions.
- **Product showcase:**
  - Keyboard-operable product tabs.
  - Logos, accessible galleries (thumbnails use `aria-pressed` and changes are announced), app links, support links and summaries.
  - All of it can be edited in admin.
- **Product centre (`/downloads/[slug]`):**
  - Direct download button showing the file name, size, version, release date and supported OS.
  - SHA-256 checksum, a link to the GitHub release page, and a plain explanation of the pre-release and release channels.
  - Code-signing status: "Not code-signed yet".
  - Instructions for checking a file with PowerShell `Get-FileHash`. No "Run anyway" advice.
  - Changelog with a download for each version, a notice for products that come bundled with Kasa, and the official NVDA Add-on Store listing for Chat Media Access.
- **Automatic release sync:**
  - Every 30 minutes at most, triggered by visits to product pages, plus a manual button in admin.
  - Draft releases are never imported, and pre-releases go to the beta channel.
  - A version is published automatically only when it is a normal release with an installer that has a GitHub SHA-256 digest.
  - If the sync fails, the existing data is kept.
  - Downloads only redirect to assets of the product's own repository.
- **Release pipeline:** template `docs/release-pipeline/windows-release.yml` covering an Authenticode signature with timestamp, a Defender scan, and checksum publishing.
- **Directory:** `/apps` groups products by need: commerce, telecom, entertainment, accessibility, education, business, logistics and operations.
- **Case studies:**
  - New Problem, Requirements, Key decisions, Key functionality and Related services sections, plus logos and galleries.
  - The Go Drops case study is filled in from its public README.
- **Confidential projects:** a project can be marked confidential. It is then never published, included in search or listed in the sitemap, and admin refuses to publish it.
- **Founder:**
  - Full name: Ofori Vicar Benjamin.
  - Heading line: "Known as Benjamin Ofori and Dr. Ancient".
  - Education: Special Education and Social Studies.
  - A dated professional journey, using only dates that can be verified.
  - Dr. Ancient has a separate section.
- **Learning centre:** guides are grouped by category, empty categories are hidden, and a course can contain lessons (`/learn/[slug]/[lessonId]`). Two guides were added for Kasa and Chat Media Access.
- **Accessibility:**
  - The main heading receives focus after client-side navigation.
  - The number of results is announced when filters change.
  - Wide tables scroll inside a labelled region.
  - Status badges carry a hidden "Status:" label.
  - Each download link names its version and file.
  - Form fields say "(required)" or "(optional)".
- **Enquiries:**
  - Quick enquiry form at `/start-a-project`.
  - Detailed form at `/start-a-project/detailed`, which saves the draft on the device and restores it.
  - `/instalments` explains how instalment plans work, without listing any prices.
- **Client portal:**
  - Invoices, payments and balances, shared documents, project messages and delivery information.
  - Support requests with replies.
  - Every request is checked on the server against the signed-in client.
- **Search:** `/search` covers products, projects, services, businesses, guides, releases and lessons. Confidential and unpublished items are excluded.
- **SEO:**
  - Each page gets its own social image from `/og`.
  - Staging sends `noindex` both as a header and as a meta tag. Indexing switches on automatically at techvisiongh.com, or by setting `ALLOW_INDEXING`.
- **Admin:**
  - Media library that accepts only PNG, JPEG and WebP. File types are checked by content, and SVG is refused.
  - Pages for support requests, invoices and payments, project messages and documents, lessons, and the "known as" name.

## 3. Historical project migration

| Initiative | Result |
|---|---|
| Kasa Assistant, Kasa Browser | Found in the Kasa repository. Listed as parts of Kasa Screen Reader. Kasa Browser stays a draft until it ships as a feature. |
| Talkative | Kasa's own README credits Talkative to **Elikem Yaw Attipoe**. It is **not** listed as a Tech Vision product. |
| Realest Pals, instalment system, business gateway, music software | No public record found on GitHub, the Netwave sites or the web. Nothing was published. Each can be added as a draft once you send evidence such as screenshots, a link or a repository. |
| Old portfolio `techvisiongh.netwavesolutions.net` | Does not resolve (DNS or tunnel failure). The similar address `techvissiongh.netwavesolution.net` serves only a copy of the Netwave data site. The old portfolio could not be read. |
| Client projects (Go Drops, Prime Farms, Natural Brains Academy) | Published after you confirmed every owner agreed. |
| Gig Connect | Listed as your own product, with a thank-you to Anointed Music and its community. |

## 4. Before and after

Screenshots are in `docs/phase2/before/` and `docs/phase2/after/`. Each page has a desktop (1440 px) and a mobile capture: home, case study, download, founder and learn, plus the new apps and search pages.

- **Home:** before, a cream page with text and grid lines. After, a navy hero with real product screens, a strip of evidence, product tabs and case studies with screenshots.
- **Kasa download:** before, a plain list of versions. After, a download card with size, checksum, OS support and signing status, a checksum guide and a full changelog.

## 5. Manual accessibility testing

Automated testing:

- axe on 26 public pages in both colour themes, plus the admin and portal pages: no violations.
- Lighthouse accessibility: 100 on every page tested.
- Keyboard-only checks on tabs, the gallery, forms and search all passed.

**Manual screen-reader testing has not been done.** It needs real devices and people who use them every day:

- NVDA and JAWS with Chrome and Firefox
- Narrator with Edge
- Kasa Screen Reader
- TalkBack on Android
- VoiceOver on iPhone and Mac

Suggested routes to test:

1. Download Kasa and verify its checksum.
2. Send a quick enquiry.
3. Save and resume the detailed form.
4. Filter projects.
5. Operate the product tabs and the gallery.
6. Sign in to the portal and read an invoice.

Please record the results in `docs/ACCESSIBILITY_REPORT.md`.

## 6. Performance (staging, Lighthouse, 18 Dec 2026)

| Page | Mobile perf | Desktop perf | LCP mobile / desktop | CLS | TBT mobile |
|---|---|---|---|---|---|
| Home | 90 | 100 | 1.1 s / 0.4 s | 0 | 410 ms |
| Kasa download | 87 | 100 | 1.2 s / 0.4 s | 0 | 510 ms |
| Go Drops case study | 92 | 100 | 1.0 s / 0.4 s | 0 | 350 ms |

What helps:

- Screenshots are WebP with small and large sizes chosen through `srcset`.
- Fonts are self-hosted, and the server holds the HTTP cache.

Total blocking time on the simulated slow phone mostly comes from the shared React runtime (103 kB). The next step would be to delay the analytics and web-vitals scripts until after the page loads.

## 7. SEO audit

- Lighthouse SEO is 61–69 on staging **only because staging is set to noindex** on purpose. Every other SEO check passes.
- Release notes from GitHub had raw URLs as link text (flagged by "link-text"). These now read as "pull request #67" or "changes v0.55.17 to v0.55.18". This was fixed and deployed (build 2).
- Every page has a canonical URL, a description, a social image and structured data. The sitemap leaves out drafts and confidential items.
- **Domain migration:**
  1. Connect techvisiongh.com.
  2. Set `SITE_URL`, then rebuild.
  3. Old addresses are covered by admin redirects and the legacy catch-all route.

## 8. Security assessment

- **Headers:**
  - Strict CSP with a nonce, `frame-ancestors 'none'`, HSTS with a two-year max-age, `X-Frame-Options: DENY` and a strict referrer policy.
  - Hostinger adds a second CSP with only `upgrade-insecure-requests`, which is harmless.
- **Client portal isolation:** tested with two clients. Client B gets "not found" for client A's documents, invoices and support requests.
- **Uploads:** the file type is checked by content, not name, and there are size limits. Files are stored outside `public`. Media is served with a sandboxed CSP and SVG is refused.
- **Admin:**
  - Two-factor sign-in is required.
  - Sessions are stored as hashes, and passwords use bcrypt.
  - Sign-in attempts are rate limited.
  - The editor accepts only fields on its allowlist.
  - Every change is audited and can be restored.
- **Downloads:** redirects go only to `github.com/<own repo>/releases/download/`.
- **npm audit:** 0 findings since 18 Dec 2026. The 6 earlier findings were fixed by pinning patched versions (`postcss` 8.5.35, `effect` 3.22.6, `deepmerge-ts` 8.0.2) through `overrides` in package.json. Earlier note, kept for history:
- **npm audit (6 findings, now fixed):**
  - Five come from the Prisma 6 command-line tooling (`effect`, `deepmerge-ts`). They run only at build time.
  - The other is the PostCSS copy inside Next 15, which processes only this project's own CSS.
  - None of them handle visitor input. The fixes need major upgrades (Prisma 7, Next 16), which I recommend as a separate, tested change.
- Testing was done only on the local copy and staging. No load or attack testing was run against production.

## 9. Download and sync tests (live on staging)

- The first visit to the Kasa page started a sync. It found **Kasa 0.55.18**, a normal release whose installer has a GitHub SHA-256 digest (`2c725697…cd21`), and published it automatically.
- Earlier versions back to 0.55.13 keep their checksums.
- The download button redirects with a 302 to `github.com/TechVisionGh/kasa-screen-reader/releases/download/v0.55.18/KasaSetup-0.55.18-x64.exe`.
- Chat Media Access shows 1.0.1 (26 KB) and 1.0.0, linked to the official NVDA Add-on Store listing. The store currently offers 1.0.0, and the page says the store can lag behind.
- Local tests covered:
  - draft releases skipped
  - pre-releases sent to beta
  - no automatic publishing without a digest
  - existing data kept when the API fails
  - redirects to other repositories refused

## 10. Unresolved issues and what I need from you

1. **Domain:** I recommend techvisiongh.com, which was available. Nothing has been bought. Your approval and the price are needed first.
2. **GitHub repository:** creating `TechVisionGh/techvisiongh-platform` was refused (403). Please create an empty public repository so the code can be pushed.
3. **Founder photo and CV:** not provided. The page uses an "OVB" monogram, and no CV is offered for download until you approve one.
4. **Kasa screenshots:** none yet. Kasa is shown with text and release data only.
5. **Code signing:** Kasa is not code-signed. A certificate is needed, and the pipeline template is ready for it.
6. **Old portfolio:** unreachable, so its content could not be checked.
7. **Gig Connect footer:** the live app's footer still says "Powered by Anointed IT and Mobile Consult" and "collaborative technology project". It should change in the Gig Connect app itself to match the acknowledgement.
8. Several of your sites link to `techvissiongh.netwavesolution.net` (misspelt). Update them to the new domain when it is live.
9. **Historical projects:** Realest Pals, the instalment system, the business gateway and the music software need evidence before they can be listed.
10. **Client logos and branding:** still needed for Prime Farms and Natural Brains Academy.
11. **Manual screen-reader testing:** see section 5.
12. **Major dependency upgrades:** Prisma 7 and Next 16 (see section 8).

## 11. Deployment and rollback

**Deploying**

1. Upload the archive with the Hostinger file upload.
2. Run `hosting_nodejs_start-build` with Node 22, app type `next`, build script `build` and source type `archive`.
3. The build runs `prisma migrate deploy`, then the run-once seed, then `next build`.

**Rolling back**

1. In hPanel, open Websites → Node.js → Deployments and choose the previous version (Phase 1 was `tvgh-deploy-5.zip`). Alternatively, rebuild from that archive.
2. The Phase 2 migration only adds columns and tables, so Phase 1 code runs against the Phase 2 database unchanged. Do not roll the database back.
3. Take a database export from hPanel before any production deploy.

**Settings**

New, both optional:

- `MEDIA_DIR`: defaults to `UPLOAD_DIR` followed by `-media`.
- `ALLOW_INDEXING`: production only.

Existing:

- `DATABASE_URL`, `SITE_URL`, `AUTH_SECRET`, `SETUP_TOKEN` and `UPLOAD_DIR`. These are stored only in Hostinger's environment variables.

## Test summary

| Check | Result |
|---|---|
| End-to-end suite (`tests/run-e2e.sh`) | 182 passed, 0 failed |
| Unit tests | 11 passed |
| TypeScript, ESLint | Clean |
| Production build | Passed locally and on Hostinger |
| Staging route smoke test | All 200; `/media/abc.png` 404 as expected |
| Staging headers | CSP, HSTS, frame denial, noindex present |
