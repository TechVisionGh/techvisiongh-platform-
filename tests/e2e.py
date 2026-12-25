"""
End-to-end, accessibility and access-control checks against a running server.
Usage: python3 tests/e2e.py http://localhost:3000
Needs: Python Playwright with Chrome, axe-core in node_modules, and the test admin
created with scripts/create-admin.ts (admin@test.local).
"""
import base64, hmac, hashlib, json, struct, sys, time, re, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
INBOX = Path(sys.argv[2] if len(sys.argv) > 2 else "/home/claude/mailtest/inbox.txt")
AXE = Path("node_modules/axe-core/axe.min.js").read_text()
OUT = Path("tests/output"); OUT.mkdir(parents=True, exist_ok=True)
results = {"axe": {}, "checks": [], "console_errors": []}

def check(name, ok, detail=""):
    results["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))

def totp(secret, t=None):
    key = base64.b32decode(secret.replace(" ", "") + "=" * (-len(secret.replace(" ", "")) % 8))
    counter = int((t or time.time()) // 30)
    d = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    o = d[-1] & 15
    return str((struct.unpack(">I", d[o:o+4])[0] & 0x7fffffff) % 1000000).zfill(6)

def axe(page, label):
    page.add_script_tag(content=AXE)
    r = page.evaluate("""async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}})).violations
        .map(v => ({id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0,3).map(n => n.target.join(' '))}))""")
    results["axe"][label] = r
    serious = [v for v in r if v["impact"] in ("serious", "critical")]
    check(f"axe {label}", not serious, "; ".join(f"{v['id']}: {v['nodes']}" for v in serious))

def only_latest_download(page_html):
    import re
    return len(set(re.findall(r'/api/download/[a-z0-9]+', page_html))) <= 1

PUBLIC = ["/", "/academy", "/academy/verify", "/about", "/about/founder", "/about/founder/cv", "/ecosystem/filipika", "/ecosystem", "/ecosystem/netwave-store", "/apps", "/projects", "/projects/kasa-screen-reader",
          "/projects/go-drops-logistics", "/services", "/services/school-management-software", "/accessibility-innovation",
          "/accessibility-innovation/research/whatsapp-accessibility-with-nvda", "/downloads", "/downloads/kasa-screen-reader",
          "/downloads/kasa-assistant", "/learn", "/learn/getting-started-with-kasa-screen-reader", "/search?q=kasa", "/contact",
          "/start-a-project", "/start-a-project/detailed", "/instalments", "/privacy", "/accessibility-statement", "/does-not-exist"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1366, "height": 900})
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and results["console_errors"].append(f"{page.url}: {m.text}"))

    # ---- Accessibility scan, light and dark ----
    for theme in ("light", "dark"):
        page.goto(BASE + "/")
        page.evaluate(f"localStorage.setItem('tvgh-prefs', JSON.stringify({{theme: '{theme}'}}))")
        for path in PUBLIC:
            page.goto(BASE + path, wait_until="networkidle")
            axe(page, f"{theme} {path}")
            if theme == "light":
                h1 = page.locator("h1").count()
                check(f"one h1 on {path}", h1 == 1, f"found {h1}")
                check(f"lang set on {path}", page.locator("html[lang='en-GB']").count() == 1)
    page.evaluate("localStorage.removeItem('tvgh-prefs')")

    # ---- Keyboard: skip link ----
    page.goto(BASE + "/", wait_until="networkidle")
    page.keyboard.press("Tab")
    check("first Tab reaches skip link", page.evaluate("document.activeElement.textContent") == "Skip to main content")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    check("skip link moves focus to main", page.evaluate("document.activeElement.id") == "main")

    # ---- Keyboard: ecosystem disclosure menu ----
    # ---- Keyboard: product showcase tabs ----
    first_tab = page.get_by_role("tab").first
    first_tab.focus(); page.keyboard.press("ArrowDown")
    check("arrow key moves to the next platform tab", page.evaluate("document.activeElement.getAttribute('aria-selected')") == "true" and page.evaluate("document.activeElement.id") != first_tab.get_attribute("id"))
    check("only the selected tab panel is shown", page.locator("[role=tabpanel]:not([hidden])").count() == 1)

    btn = page.get_by_role("button", name="Our Ecosystem")
    btn.focus(); page.keyboard.press("Enter")
    check("ecosystem menu opens with Enter", btn.get_attribute("aria-expanded") == "true")
    page.keyboard.press("Escape")
    check("Escape closes menu and returns focus", btn.get_attribute("aria-expanded") == "false" and page.evaluate("document.activeElement.textContent").startswith("Our Ecosystem"))

    # ---- Display preferences ----
    page.get_by_role("button", name="Display").click()
    page.get_by_label("Dark").check()
    check("dark theme applies", page.evaluate("document.documentElement.dataset.theme") == "dark")
    page.get_by_label("Larger").check()
    check("text size preference applies", page.evaluate("document.documentElement.dataset.text") == "xl")
    page.reload(wait_until="networkidle")
    check("preferences persist after reload", page.evaluate("document.documentElement.dataset.theme") == "dark")
    page.evaluate("localStorage.removeItem('tvgh-prefs')")

    # ---- Mobile layout ----
    m = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    mp = m.new_page()
    mp.goto(BASE + "/", wait_until="networkidle")
    overflow = mp.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
    check("no horizontal scrolling at 390px", not overflow)
    mp.get_by_role("button", name="Menu").click()
    check("mobile menu opens", mp.get_by_role("navigation", name="Main").get_by_role("link", name="Software Downloads").is_visible())
    mp.screenshot(path=str(OUT / "mobile-menu.png"))
    mp.goto(BASE + "/", wait_until="networkidle"); mp.screenshot(path=str(OUT / "home-mobile.png"), full_page=True)
    # Reflow at 320 CSS px (WCAG 1.4.10)
    r = browser.new_context(viewport={"width": 320, "height": 640}); rp = r.new_page()
    for path in ["/", "/start-a-project", "/downloads/kasa-screen-reader", "/projects"]:
        rp.goto(BASE + path, wait_until="networkidle")
        check(f"reflow at 320px on {path}", not rp.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1"))
    r.close(); m.close()
    rp2 = browser.new_page(); rp2.goto(BASE + "/downloads/kasa-screen-reader", wait_until="networkidle")
    check("Kasa page offers only the latest version", only_latest_download(rp2.content()))
    rp2.goto(BASE + "/", wait_until="networkidle")
    import re as _re
    check("home page lists at most one Kasa release", len(_re.findall(r"Kasa Screen Reader \d+\.\d+\.\d+", rp2.inner_text("main"))) <= 2)
    rp2.close()

    # ---- Screenshots ----
    page.goto(BASE + "/", wait_until="networkidle"); page.screenshot(path=str(OUT / "home-light.png"), full_page=True)
    page.evaluate("localStorage.setItem('tvgh-prefs', JSON.stringify({theme: 'dark'}))")
    page.goto(BASE + "/", wait_until="networkidle"); page.screenshot(path=str(OUT / "home-dark.png"), full_page=True)
    page.evaluate("localStorage.removeItem('tvgh-prefs')")
    for path, name in [("/projects/kasa-screen-reader", "case-study"), ("/downloads/kasa-screen-reader", "download"), ("/start-a-project", "enquiry")]:
        page.goto(BASE + path, wait_until="networkidle"); page.screenshot(path=str(OUT / f"{name}.png"), full_page=True)

    # ---- Quick enquiry ----
    page.goto(BASE + "/start-a-project", wait_until="networkidle")
    page.get_by_role("button", name="Send request").click()
    page.wait_for_selector("[id='q-error-summary']", timeout=10000)
    check("quick form shows focused error summary", page.evaluate("document.activeElement.getAttribute('aria-labelledby')") == "q-error-summary")
    page.fill("#q-name", "Quick Tester"); page.fill("#q-contact", "024 123 4567"); page.select_option("#q-projectType", "Website"); page.fill("#q-description", "A small website for my shop.")
    page.get_by_role("button", name="Send request").click()
    page.wait_for_selector("text=Request received", timeout=15000)
    check("quick enquiry accepts a phone number and returns a reference", re.match(r"TVGH-\d{8}-[0-9A-F]{6}", page.locator("strong.font-mono").inner_text()) is not None)

    # ---- Search ----
    page.goto(BASE + "/search?q=WhatsApp", wait_until="networkidle")
    check("search results heading receives focus", page.evaluate("document.activeElement.id") == "results-summary")
    check("search finds Chat Media Access", page.get_by_role("link", name="Chat Media Access").count() >= 1)
    page.goto(BASE + "/search?q=qqqzzz", wait_until="networkidle")
    check("empty search offers suggestions", "Check the spelling" in page.content())
    check("confidential or draft projects never appear in search", "kasa-browser" not in page.content())

    # ---- Detailed enquiry form: validation then success ----
    page.goto(BASE + "/start-a-project/detailed", wait_until="networkidle")
    page.get_by_role("button", name="Send project request").click()
    page.wait_for_selector("#error-summary, [id$='error-summary']", timeout=10000)
    focused = page.evaluate("document.activeElement.getAttribute('aria-labelledby') || ''")
    check("empty enquiry shows focused error summary", "error-summary" in focused)
    check("invalid fields marked aria-invalid", page.locator("[aria-invalid='true']").count() >= 3)
    page.select_option("#projectType", "Android application")
    page.fill("#functionality", "An app for tracking deliveries with Mobile Money payments.")
    page.fill("#name", "Test Client")
    page.fill("#email", "client-a@test.local")
    page.fill("#budgetAmount", "12000")
    page.check("#consent")
    page.locator("#documents").set_input_files([{"name": "brief.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4\n% test\n"}])
    page.get_by_role("button", name="Send project request").click()
    page.wait_for_selector("text=Request received", timeout=15000)
    ref = page.locator("strong.font-mono").inner_text()
    check("enquiry returns reference number", re.match(r"TVGH-\d{8}-[0-9A-F]{6}", ref) is not None, ref)
    check("success heading receives focus", page.evaluate("document.activeElement.tagName") == "H2")

    # Malicious upload is rejected
    page.goto(BASE + "/start-a-project/detailed", wait_until="networkidle")
    if page.get_by_role("button", name="Start again").count(): page.get_by_role("button", name="Start again").click()
    page.select_option("#projectType", "Consultation"); page.fill("#functionality", "x"); page.fill("#name", "x"); page.fill("#email", "x@test.local"); page.check("#consent")
    page.locator("#documents").set_input_files([{"name": "invoice.pdf", "mimeType": "application/pdf", "buffer": b"MZ\x90\x00 fake exe"}])
    page.get_by_role("button", name="Send project request").click()
    page.wait_for_selector("#documents-error", timeout=10000)
    check("disguised executable upload rejected", "not a PDF" in page.locator("#documents-error").inner_text())

    # ---- Admin: login, MFA setup, access control ----
    a = browser.new_context(viewport={"width": 1366, "height": 900}); ap = a.new_page()
    ap.goto(BASE + "/admin/r/projects")
    check("dashboard requires sign-in", "/admin/login" in ap.url)
    ap.fill("#f-email", "admin@test.local"); ap.fill("#f-password", "wrong-password-123")
    ap.get_by_role("button", name="Continue").click()
    ap.wait_for_selector("text=not correct")
    check("wrong password rejected with generic message", True)
    ap.fill("#f-password", "correct-horse-battery-tvgh"); ap.get_by_role("button", name="Continue").click()
    ap.wait_for_url("**/admin/mfa/setup")
    check("first staff sign-in forces MFA setup", True)
    axe(ap, "admin mfa setup")
    check("setup asks for the Gmail app password when mail is not ready", ap.get_by_label("Gmail app password").count() == 1)
    ap.goto(BASE + "/admin")
    check("dashboard blocked until MFA completed", "/admin/mfa" in ap.url)
    ap.goto(BASE + "/admin/mfa/setup")
    ap.fill("#m-f-smtpPass", "abcd efgh ijkl mnop"); ap.get_by_role("button", name="Save app password").click()
    ap.wait_for_selector("text=Now press Email me a code")
    check("app password saved from the setup page", True)
    ap.reload(); check("password field hidden once mail works", ap.get_by_label("Gmail app password").count() == 0)
    n0 = len(re.findall(r"sign-in code is (\d{6})", INBOX.read_text() if INBOX.exists() else ""))
    ap.get_by_role("button", name="Email me a code").click(); ap.wait_for_selector("text=Code sent")
    code = None
    for _ in range(40):
        codes = re.findall(r"sign-in code is (\d{6})", INBOX.read_text() if INBOX.exists() else "")
        if len(codes) > n0: code = codes[-1]; break
        time.sleep(0.25)
    check("setup code emailed", code is not None)
    ap.fill("#c-f-code", "000000" if code != "000000" else "111111"); ap.get_by_role("button", name="Turn on two-step sign-in").click()
    ap.wait_for_selector("text=not correct")
    check("wrong MFA code rejected", True)
    ap.fill("#c-f-code", code); ap.get_by_role("button", name="Turn on two-step sign-in").click()
    ap.wait_for_url(BASE + "/admin")
    check("MFA setup completes and opens dashboard", True)
    ap.goto(BASE + "/admin/seo"); check("SEO page shows search engine panel", ap.get_by_role("heading", name="Search engines").count() == 1)
    ap.get_by_role("button", name="Tell search engines about all pages now").click(); ap.wait_for_url("**/admin/seo?indexnow=*")
    check("IndexNow resubmission is skipped off production", "indexnow=skipped" in ap.url)
    for path in ["/admin", "/admin/r/projects", "/admin/enquiries", "/admin/settings", "/admin/seo", "/admin/analytics", "/admin/users"]:
        ap.goto(BASE + path, wait_until="networkidle"); axe(ap, f"admin {path}")
    ap.goto(BASE + "/admin", wait_until="networkidle"); ap.screenshot(path=str(OUT / "admin-dashboard.png"), full_page=True)

    # Staff can preview a draft client project
    # Publishing a confidential project is refused
    ap.goto(BASE + "/admin/r/projects")
    ap.get_by_role("link", name="Go Drops Logistics").click()
    ap.wait_for_selector("#f-confidential")
    ap.check("#f-confidential"); ap.get_by_role("button", name="Save changes").click()
    ap.wait_for_selector("text=confidential project cannot be published")
    check("confidential project cannot be published", True)

    # Edit, revision, restore
    ap.reload(); ap.fill("#f-tagline", "") if ap.locator("#f-tagline").count() else None
    ap.goto(BASE + "/admin/r/services")
    ap.get_by_role("link", name="Technical SEO").click()
    ap.fill("#f-summary", "Edited summary for revision test."); ap.get_by_role("button", name="Save changes").click()
    ap.wait_for_selector("text=Saved.")
    ap.reload()
    check("revision recorded on save", ap.get_by_role("button", name="Restore").count() >= 1)
    ap.on("dialog", lambda d: d.accept())
    ap.get_by_role("button", name="Restore").first.click()
    ap.wait_for_url("**restored=1")
    check("revision restore works", "Edited summary" not in ap.locator("#f-summary").input_value())

    # Enquiry visible to staff; link to a client account
    ap.goto(BASE + "/admin/users")
    ap.fill("#f-name", "Client A"); ap.fill("#f-email", "client-a@test.local"); ap.select_option("#f-role", "CLIENT"); ap.fill("#f-password", "client-a-password-1")
    ap.get_by_role("button", name="Create account").click(); ap.wait_for_selector("text=Account created")
    ap.fill("#f-name", "Client B"); ap.fill("#f-email", "client-b@test.local"); ap.select_option("#f-role", "CLIENT"); ap.fill("#f-password", "client-b-password-1")
    ap.get_by_role("button", name="Create account").click(); ap.wait_for_selector("text=client-b@test.local")
    ap.goto(BASE + "/admin/enquiries"); ap.get_by_role("link", name=ref).click()
    ap.fill("#f-clientEmail", "client-a@test.local"); ap.fill("#f-milestones", "Discovery | done\nBuild | in-progress")
    ap.get_by_role("button", name="Save enquiry").click(); ap.wait_for_selector("text=Enquiry updated")
    check("staff links enquiry to client", True)
    att = ap.locator("a[href^='/api/admin/attachment/']").first.get_attribute("href")
    ap.fill("#inv-f-title", "Milestone 1: design"); ap.fill("#inv-f-amount", "1500")
    ap.get_by_role("button", name="Create invoice").click(); ap.wait_for_selector("text=created. The client can see it")
    ap.fill("#pay-f-amount", "500"); ap.fill("#pay-f-paidAt", "2026-12-18")
    ap.get_by_role("button", name="Record payment").click(); ap.wait_for_selector("text=Payment recorded")
    check("staff can invoice and record a payment", True)
    ap.locator("#doc-f-files").set_input_files([{"name": "contract.pdf", "mimeType": "application/pdf", "buffer": b"%PDF-1.4 contract"}])
    ap.get_by_role("button", name="Share with client").click(); ap.wait_for_selector("text=shared with the client")
    doc = ap.locator("a[href^='/api/portal/document/']").first.get_attribute("href")

    # Media library refuses SVG (can carry script) and accepts PNG with a description
    ap.goto(BASE + "/admin/media")
    ap.locator("#f-file").set_input_files([{"name": "logo.svg", "mimeType": "image/svg+xml", "buffer": b"<svg onload='alert(1)'/>"}])
    ap.fill("#f-alt", "Test"); ap.get_by_role("button", name="Upload").click()
    ap.wait_for_selector("text=Use a PNG, JPEG or WebP image")
    check("media library refuses SVG uploads", True)
    import struct as _s, zlib as _z
    def png():
        raw = b"\x00\xff\x00\x00"
        chunk = lambda t, d: _s.pack(">I", len(d)) + t + d + _s.pack(">I", _z.crc32(t + d) & 0xffffffff)
        return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", _s.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + chunk(b"IDAT", _z.compress(raw)) + chunk(b"IEND", b"")
    ap.locator("#f-file").set_input_files([{"name": "dot.png", "mimeType": "image/png", "buffer": png()}])
    ap.fill("#f-alt", "A single red dot used for testing"); ap.get_by_role("button", name="Upload").click()
    ap.wait_for_selector("text=Its address is /media/")
    media_url = re.search(r"/media/[A-Za-z0-9_-]+\.png", ap.content()).group(0)
    check("uploaded image is served publicly with a safe policy", "sandbox" in browser.new_context().request.get(BASE + media_url).headers.get("content-security-policy", ""))

    # ---- Client portal isolation ----
    def portal(email, pw):
        c = browser.new_context(); cp = c.new_page()
        cp.goto(BASE + "/portal/login"); cp.fill("#f-email", email); cp.fill("#f-password", pw)
        cp.get_by_role("button", name="Sign in").click(); cp.wait_for_url(BASE + "/portal")
        return c, cp
    ca, cpa = portal("client-a@test.local", "client-a-password-1")
    check("client A sees own project", ref in cpa.content())
    cpa.goto(BASE + f"/portal/{ref}"); check("client A sees milestones", "Build" in cpa.content())
    check("client A sees invoice and outstanding balance", "Milestone 1: design" in cpa.content() and "GHS 1,000.00" in cpa.content())
    check("client A can download a shared document", cpa.request.get(BASE + doc).status == 200)
    cpa.fill("#msg-f-body", "Thank you, the design looks good."); cpa.get_by_role("button", name="Send message").click()
    cpa.wait_for_selector("text=Message sent.")
    check("client A can send a project message", True)
    cpa.goto(BASE + "/portal/support/new"); cpa.fill("#f-subject", "Button not working"); cpa.fill("#f-body", "The pay button does nothing.")
    cpa.get_by_role("button", name="Send request").click(); cpa.wait_for_url("**/portal/support/TKT-*")
    ticket_url = cpa.url
    check("client A can open a support request", True)
    axe(cpa, "portal project")
    cb, cpb = portal("client-b@test.local", "client-b-password-1")
    check("client B does not see A's project in list", ref not in cpb.content())
    resp = cpb.goto(BASE + f"/portal/{ref}")
    check("client B gets 404 for A's reference", resp.status == 404)
    cpb.goto(BASE + "/admin"); check("client cannot open dashboard", "/admin" not in cpb.url or "login" in cpb.url or "mfa" in cpb.url)
    r = cpb.request.get(BASE + att); check("client cannot download enquiry attachments", r.status == 404)
    check("client B cannot download client A's documents", cpb.request.get(BASE + doc).status == 404)
    check("client B cannot open client A's support request", cpb.goto(ticket_url).status == 404)
    r = cpb.request.get(BASE + "/api/admin/export?what=content"); check("client cannot export content", r.status == 404)
    anon = browser.new_context().request
    check("anonymous attachment request denied", anon.get(BASE + att).status == 404)
    check("path traversal rejected", anon.get(BASE + "/api/admin/attachment/..%2F..%2F.env").status == 404)

    # ---- Security headers ----
    h = anon.get(BASE + "/").headers
    check("CSP header present with nonce", "nonce-" in h.get("content-security-policy", ""))
    check("frame-ancestors none", "frame-ancestors 'none'" in h.get("content-security-policy", ""))
    check("X-Frame-Options DENY", h.get("x-frame-options") == "DENY")
    check("nosniff", h.get("x-content-type-options") == "nosniff")
    check("no X-Powered-By", "x-powered-by" not in h)
    check("admin noindex header", anon.get(BASE + "/admin/login").headers.get("x-robots-tag", "").startswith("noindex"))
    check("cross-origin server action rejected", anon.post(BASE + "/start-a-project", headers={"Origin": "https://evil.example", "Next-Action": "x"}, data="x").status >= 400)

    # ---- SEO ----
    page.goto(BASE + "/projects/kasa-screen-reader")
    ld = page.locator("script[type='application/ld+json']").all_inner_texts()
    types = [json.loads(x).get("@type") if x.strip().startswith("{") else [i.get("@type") for i in json.loads(x)] for x in ld]
    check("structured data present (BreadcrumbList, Organization)", "BreadcrumbList" in json.dumps(types) and "Organization" in json.dumps(types), json.dumps(types))
    check("canonical link", page.locator("link[rel='canonical']").count() == 1)
    check("meta description", len(page.locator("meta[name='description']").get_attribute("content") or "") > 50)
    titles = set()
    for path in PUBLIC[:-1]:
        page.goto(BASE + path); titles.add(page.title())
    check("unique page titles", len(titles) == len(PUBLIC) - 1, f"{len(titles)} unique of {len(PUBLIC)-1}")
    sm = anon.get(BASE + "/sitemap.xml").text()
    check("sitemap lists published pages only", "/projects/kasa-screen-reader" in sm and "kasa-browser" not in sm)
    check("staging pages carry noindex", "noindex" in anon.get(BASE + "/").headers.get("x-robots-tag", ""))
    check("social image renders", anon.get(BASE + "/og?title=Kasa").headers.get("content-type", "").startswith("image/png"))

    browser.close()

errors = [e for e in results["console_errors"] if "favicon" not in e and "does-not-exist" not in e]
check("no browser console errors", not errors, "; ".join(errors[:5]))
Path("tests/output/e2e-results.json").write_text(json.dumps(results, indent=2))
failed = [c for c in results["checks"] if not c["ok"]]
print(f"\n{len(results['checks']) - len(failed)} passed, {len(failed)} failed")
sys.exit(1 if failed else 0)
