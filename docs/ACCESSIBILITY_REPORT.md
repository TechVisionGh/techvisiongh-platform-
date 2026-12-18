# Accessibility test report

Target: WCAG 2.2 level AA across the public website, client portal and dashboard.
Test date: 17 December 2026, local production build. Re-run with `tests/run-e2e.sh`.

**An automated pass is not a compliance claim.** Manual screen reader testing on real devices
(section 3) must be completed before the accessibility statement is relied on.

## 1. Automated results (axe-core 4.14, rule sets wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice)

| Scope | Pages | Serious or critical violations |
| --- | --- | --- |
| Public pages, light theme | 19 (including 404) | 0 |
| Public pages, dark theme | 19 | 0 |
| Dashboard | MFA setup, home, projects, enquiries, settings, SEO, analytics, users | 0 |
| Client portal | Project page | 0 |

Lighthouse accessibility score: 100 on the four pages measured.

## 2. Scripted keyboard and behaviour checks (all passed)

- First Tab reaches "Skip to main content"; Enter moves focus to the main region.
- Ecosystem menu opens with Enter, closes with Escape, and focus returns to its button.
- One `h1` per page; `lang="en-GB"` on every page.
- Display preferences (theme, text size, contrast, motion, spacing) apply and persist; operating
  system reduced-motion and forced-colours settings are respected.
- No horizontal scrolling at 390 px and reflow at 320 px (WCAG 1.4.10) on home, enquiry form,
  download page and projects.
- Failed form submission: error summary receives focus, links to each field, invalid fields carry
  `aria-invalid` and `aria-describedby` error text prefixed "Error:".
- Successful submission: the confirmation heading receives focus.
- All controls have a target size of at least 24×24 px (WCAG 2.5.8); primary buttons are 48 px tall.

## 3. Manual testing still required

| Assistive technology | Platform | Status |
| --- | --- | --- |
| NVDA (latest) with Chrome and Firefox | Windows | **Not yet done** |
| JAWS | Windows | **Not yet done** |
| Narrator with Edge | Windows | **Not yet done** |
| Kasa Screen Reader | Windows | **Not yet done** |
| TalkBack with Chrome | Android | **Not yet done** |
| VoiceOver with Safari | iOS and macOS | **Not yet done** |

Suggested script for each: navigate by landmarks and headings on the home page; open and close
the ecosystem menu and the Display panel; submit the project form empty, then correctly; sign in to
the dashboard including the code step; add a draft article and preview it; sign in to the portal.
Record results in this table and fix anything found before launch.

## 4. Design decisions that support accessibility

- Native HTML first: `details`/`summary` for the ecosystem accordion, disclosure buttons (not ARIA
  menus) for navigation, real tables for data, `fieldset`/`legend` for grouped fields.
- The ecosystem diagram has a text alternative listing every node; the same information follows as
  a list. The Kasa speech-history illustration is hidden from assistive technology and captioned.
- Forms are not cleared on error; values are restored.
- No drag and drop anywhere; no time limits except the 12-hour session.
- The MFA setup key is shown as grouped text so a QR code is not required.
- Colour is never the only indicator: status tags also carry text.
- Videos are embedded only with a transcript field; the SEO health page flags videos without one.

## 5. Open items

1. Manual screen reader testing (section 3).
2. Cover screenshots for case studies are not yet available; when added, each needs a description
   (the editor requires it and SEO health reports any that are missing).
3. Third-party sites linked from the ecosystem (Netwave Store, Gig Connect) are outside this report.

## Phase 2 (18 December 2026)

Automated: axe found no violations on 26 public pages in light and dark sections, plus admin and portal pages; Lighthouse accessibility 100 on all pages tested on staging.
Added: focus on the main heading after navigation, announced filter results, scrollable labelled tables, hidden "Status:" labels, version-specific download link text, readable names for raw URLs in release notes, "(required)"/"(optional)" field labels, keyboard product tabs and an announced gallery.

Manual screen-reader testing (NVDA, JAWS, Narrator, Kasa, TalkBack, VoiceOver) is still to be done; record results here.

| Screen reader / browser | Tester | Date | Result |
|---|---|---|---|
| NVDA + Chrome | | | |
| JAWS + Chrome | | | |
| Narrator + Edge | | | |
| Kasa Screen Reader | | | |
| TalkBack + Chrome (Android) | | | |
| VoiceOver + Safari (iPhone) | | | |
