#!/usr/bin/env bash
# Resets test accounts and rate limits in the LOCAL test database, then runs the browser tests.
set -euo pipefail
mysql -uroot tvgh -e "DELETE FROM User WHERE email LIKE '%@test.local'; DELETE FROM RateLimit; DELETE FROM Setting WHERE Setting.key='mail:smtpPass';"
ADMIN_PASSWORD='correct-horse-battery-tvgh' npx tsx scripts/create-admin.ts admin@test.local "Test Admin" >/dev/null
python3 tests/e2e.py "${1:-http://localhost:3000}" "${2:-/home/claude/mailtest/inbox.txt}"
mysql -uroot tvgh -e "DELETE FROM User WHERE email LIKE '%@test.local'; DELETE FROM RateLimit;"
ADMIN_PASSWORD='correct-horse-battery-tvgh' npx tsx scripts/create-admin.ts admin@test.local "Test Admin" >/dev/null
python3 tests/e2e_email.py "${1:-http://localhost:3000}" "${2:-/home/claude/mailtest/inbox.txt}"
mysql -uroot tvgh -e "DELETE FROM User WHERE email LIKE '%@test.local'; DELETE FROM RateLimit; DELETE FROM Course; DELETE FROM CourseImport; DELETE FROM Setting WHERE Setting.key IN ('mail:smtpPass','academy-content:v1','academy-content:v2') OR Setting.key LIKE 'key:%';"
ADMIN_PASSWORD='correct-horse-battery-tvgh' npx tsx scripts/create-admin.ts admin@test.local "Test Admin" >/dev/null
python3 tests/e2e_academy.py "${1:-http://localhost:3000}" "${2:-/home/claude/mailtest/inbox.txt}" "${3:-}"
