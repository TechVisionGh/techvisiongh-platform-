# Operations: backups, recovery, monitoring and updates

## Backups

| What | How | How often |
| --- | --- | --- |
| Database (everything, including enquiries and accounts) | Hostinger automatic backups (hPanel > Websites > Backups) | Daily (plan dependent) |
| Database, off-site copy | hPanel > Databases > phpMyAdmin > Export, or `mysqldump` over SSH; store encrypted (for example a password-protected 7-Zip archive) outside Hostinger | Weekly |
| Uploaded enquiry documents | Copy `UPLOAD_DIR` with the database export | Weekly |
| Media library | Copy `MEDIA_DIR` (default `UPLOAD_DIR-media`) | Weekly |
| Website content only | Dashboard > Backups > "Download all website content" (JSON) | Before large edits |
| Code | GitHub repository | Every change |

```bash
# Over SSH. The password is read from a prompt, not typed on the command line.
mysqldump -h 127.0.0.1 -u USER -p DATABASE | gzip > tvgh-$(date +%F).sql.gz
```

## Restore test (monthly)

1. Create a temporary empty database on the plan.
2. Import the latest export into it.
3. Run `DATABASE_URL=...temp... npx prisma migrate status`: it should report the schema is up to date.
4. Count rows in `Project` and `Enquiry` and compare with the dashboard.
5. Delete the temporary database. Note the date in the audit log by saving any setting.

## Recovery

- **Bad content edit**: restore from the item's revision history.
- **Deleted item**: Dashboard > Backups > Deleted items.
- **Bad deploy**: redeploy the previous commit from hPanel > Git, or revert on GitHub.
- **Database loss**: restore the latest Hostinger backup, then the uploads folder.

## Monitoring

- Dashboard home shows failed integrations; published content is never changed by a failed sync.
- Analytics shows real-user Core Web Vitals.
- Add an external uptime check (for example a free plan of an uptime service) on `/` and `/api/pv`.
- Hostinger hPanel shows Node.js logs for application errors.

## Dependency and security updates (monthly)

```bash
npm audit --omit=dev
npm outdated
npm update && npm test && npm run build
```

Enable GitHub Dependabot alerts on the repository. Rotate `AUTH_SECRET` if it may have leaked;
this signs everyone out.
