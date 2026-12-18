# Tech Vision GH Digital Solution: corporate platform

The website, content management system, client portal and software download centre for
**Tech Vision GH Digital Solution** (Accra, Ghana).

Live site: **[techvisiongh.com](https://techvisiongh.com)**

*Engineering Beyond Boundaries. Innovation Beyond Sight.*

## What is in it

| Area | Path | Notes |
| --- | --- | --- |
| Home, about, founder profile | `/`, `/about`, `/about/founder` | Founder details and visibility are managed in Settings |
| Ecosystem directory | `/ecosystem` | Businesses Tech Vision GH owns or runs, with capability status |
| Portfolio and case studies | `/projects` | Database-driven, with search, filters and sort; client work is labelled as client-owned |
| Services | `/services` | 19 service pages, each with deliverables, audience, process and payment options |
| Accessibility and innovation lab | `/accessibility-innovation` | Research by stage, accessibility problem reports, tester sign-up |
| Software download centre | `/downloads` | Stable and beta channels, release history, checksums, synced from public GitHub releases |
| Learning and resources | `/learn` | Articles, courses, guides; video with transcript |
| Project enquiries | `/start-a-project` | Reference numbers, currencies, documents, notifications |
| Client portal | `/portal` | Clients see only their own projects, milestones and quotations |
| Dashboard | `/admin` | Content, enquiries, users, SEO health, analytics, integrations, audit log, backups |

## Technology

- Next.js 15 (App Router, server rendering, TypeScript strict) and React 19
- Tailwind CSS 4 with a custom design system (`src/app/globals.css`); self-hosted variable fonts
- Prisma 6 with **MySQL/MariaDB** (Hostinger web hosting provides MySQL, not PostgreSQL)
- Server-side sessions, bcrypt password hashing, mandatory TOTP two-step sign-in for staff
- No client-side rendering of content: every page works without JavaScript except the
  display-preferences panel and form enhancements

## Local development

```bash
cp .env.example .env          # fill DATABASE_URL, SITE_URL, AUTH_SECRET
npm install
npx prisma migrate deploy     # create tables
npm run db:seed               # verified content from the December 2026 audit
ADMIN_PASSWORD='a-long-password' npm run create-admin -- you@example.com "Your Name"
npm run dev
```

Open http://localhost:3000, and http://localhost:3000/admin to sign in. The first staff sign-in
asks you to set up an authenticator app.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Generates Prisma client, applies migrations, builds Next.js |
| `npm start` | Starts the production server on `$PORT` (default 3000) |
| `npm test` | Unit tests (MFA codes, form validation, sanitising, upload paths) |
| `tests/run-e2e.sh` | Browser tests: accessibility (axe), keyboard, forms, MFA, access control, headers, SEO. **Local test database only**: it deletes `*@test.local` users |
| `npm run lint`, `npm run typecheck` | Static checks |

## Documentation

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Hostinger deployment, environment variables, domain switch
- [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md): day-to-day administration (written for screen reader users)
- [docs/OPERATIONS.md](docs/OPERATIONS.md): backups, restore tests, monitoring, updates
- [docs/SECURITY.md](docs/SECURITY.md): security controls and how each threat is handled
- [docs/MIGRATION_REPORT.md](docs/MIGRATION_REPORT.md): what was imported, what is missing, what needs confirmation
- [docs/ACCESSIBILITY_REPORT.md](docs/ACCESSIBILITY_REPORT.md): automated and manual test results, open items
- [docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md): measurements and Core Web Vitals monitoring

## Content rules built into the system

- Client projects cannot be published until client approval is recorded.
- Testimonials cannot be published unless confirmed with the person.
- New releases found on GitHub stay unpublished until an administrator approves them.
- Download links must point to GitHub; download counts only include downloads started on this site.
- Every content save keeps the previous version, which can be restored.
