"""Email two-step sign-in, against a local mail catcher writing to INBOX. Run with SMTP pointed at it."""
import re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
INBOX = Path(sys.argv[2])
passed = failed = 0
def check(name, ok):
    global passed, failed
    print(("PASS " if ok else "FAIL ") + name); passed += ok; failed += (not ok)

def latest_code(before):
    for _ in range(40):
        text = INBOX.read_text() if INBOX.exists() else ""
        codes = re.findall(r"sign-in code is (\d{6})", text)
        if len(codes) > before: return codes[-1], len(codes)
        time.sleep(0.25)
    return None, before

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto(BASE + "/admin/login")
    pg.fill("#f-email", "admin@test.local"); pg.fill("#f-password", "correct-horse-battery-tvgh")
    pg.get_by_role("button", name="Continue").click(); pg.wait_for_url("**/admin/mfa/setup")
    check("setup offers email codes when email is configured", pg.get_by_text("we will email a 6-digit code").count() > 0)
    check("address is masked", "ad•••" in pg.content() or "ad••" in pg.content())
    n = 0
    pg.get_by_role("button", name="Email me a code").click(); pg.wait_for_selector("text=Code sent")
    code, n = latest_code(n); check("setup code arrives by email", code is not None)
    pg.get_by_role("button", name="Email me a code").click(); pg.wait_for_selector("text=less than a minute ago")
    check("resend within a minute is refused", True)
    pg.fill("#c-f-code", "000000" if code != "000000" else "111111"); pg.get_by_role("button", name="Turn on two-step sign-in").click()
    pg.wait_for_selector("text=not correct"); check("wrong email code rejected", True)
    pg.fill("#c-f-code", code); pg.get_by_role("button", name="Turn on two-step sign-in").click()
    pg.wait_for_url(BASE + "/admin"); check("email setup opens dashboard", True)
    # sign out, sign in again: code sent automatically
    pg.context.clear_cookies()
    pg.goto(BASE + "/admin/login")
    pg.fill("#f-email", "admin@test.local"); pg.fill("#f-password", "correct-horse-battery-tvgh")
    pg.get_by_role("button", name="Continue").click(); pg.wait_for_url("**/admin/mfa?sent=1")
    code2, n = latest_code(n); check("sign-in sends a code automatically", code2 is not None)
    pg.goto(BASE + "/admin"); check("dashboard blocked before code", "/admin/mfa" in pg.url)
    pg.goto(BASE + "/admin/mfa?sent=1")
    pg.fill("#v-f-code", code); 
    if code == code2: pg.fill("#v-f-code", "123456")
    pg.get_by_role("button", name="Verify").click(); pg.wait_for_selector("text=not correct")
    check("old setup code no longer works", True)
    pg.fill("#v-f-code", code2); pg.get_by_role("button", name="Verify").click()
    pg.wait_for_url(BASE + "/admin"); check("email code signs in", True)
    # brute force lockout on a fresh session
    pg.context.clear_cookies()
    pg.goto(BASE + "/admin/login")
    pg.fill("#f-email", "admin@test.local"); pg.fill("#f-password", "correct-horse-battery-tvgh")
    pg.get_by_role("button", name="Continue").click(); pg.wait_for_url("**/admin/mfa?sent=1")
    code3, n = latest_code(n)
    wrong = "000001" if code3 != "000001" else "000002"
    for _ in range(5):
        pg.fill("#v-f-code", wrong); pg.get_by_role("button", name="Verify").click(); pg.wait_for_timeout(400)
    pg.fill("#v-f-code", code3); pg.get_by_role("button", name="Verify").click(); pg.wait_for_timeout(800)
    check("correct code refused after 5 wrong tries", "/admin/mfa" in pg.url)
    b.close()
print(f"\n{passed} passed, {failed} failed"); sys.exit(1 if failed else 0)
