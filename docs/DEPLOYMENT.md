# Deployment (Hostinger Node.js hosting)

The platform runs as a Node.js website on Hostinger web hosting, with a MySQL database
on the same plan. Hostinger builds from the GitHub repository.

## 1. One-time setup

1. **Database**: hPanel > Databases > MySQL. Create a database and user. The app connects to
   `127.0.0.1:3306` (not `localhost`, which may resolve to IPv6).
2. **Website**: create a Node.js website, connected to `TechVisionGh/techvisiongh-platform`, branch `main`.
   - Node version 20 or 22
   - Build command: `npm run build` (runs `prisma generate`, `prisma migrate deploy`, `next build`)
   - Start command: `npm start`
3. **Environment variables** (hPanel > Node.js > Environment variables). Never commit them.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE` |
| `SITE_URL` | The public address, no trailing slash. Staging: the hostingersite.com address |
| `AUTH_SECRET` | 48+ random characters |
| `UPLOAD_DIR` | A folder outside `public`, for example `/home/USER/tvgh-uploads` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `NOTIFY_EMAIL` | Optional: enquiry notifications (Hostinger mail: `smtp.hostinger.com`, 465) |
| `SETUP_TOKEN` | 32+ random characters, for the one-time administrator setup link |
| `GITHUB_TOKEN` | Optional, read-only, public repositories |
| `MEDIA_DIR` | Optional. Folder for the media library; defaults to `UPLOAD_DIR` followed by `-media` |
| `ALLOW_INDEXING` | Production only. Set to `true` to let search engines index a host other than techvisiongh.com. Leave unset on staging |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | Optional |

4. **First content and account**: the build seeds the verified content once per database. Then open
   `https://YOUR-SITE/admin/setup?token=SETUP_TOKEN` and create the administrator with your own password.
   The page stops working as soon as an account exists. Sign in at `/admin` and set up the authenticator app.
   (Alternative over SSH: `npm run create-admin -- you@example.com "Your Name"`.)

## 2. Staging and indexing

Any `SITE_URL` that is not techvissiongh.com is blocked from search engines by `robots.txt`.
Set `ALLOW_INDEXING=true` only on production if you use a different domain.

On Hostinger's temporary `*.hostingersite.com` addresses, Hostinger serves its own `robots.txt`
and adds an `upgrade-insecure-requests` policy header. Both are harmless; the site's own robots
rules apply once a real domain is connected.

## 3. Moving techvissiongh.com to the new site

1. In hPanel, add techvissiongh.com to the Node.js website (or move the domain from the old site).
2. Point DNS to Hostinger; keep existing MX and TXT (email, verification) records.
3. Install SSL and turn on the HTTPS redirect.
4. Change `SITE_URL` to `https://techvissiongh.com` and redeploy.
5. In Google Search Console and Bing Webmaster Tools, submit `https://techvissiongh.com/sitemap.xml`.
6. Check the Pages report for old URLs returning 404 and add redirects in Dashboard > Redirects.

## 4. Updating

Every push to `main` can redeploy automatically (hPanel > Git > auto-deploy). Migrations run during
the build. If a build fails, Hostinger keeps the last working version online.
