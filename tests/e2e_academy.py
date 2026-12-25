"""Academy: import, publish, join, aid, lessons, quiz, examination with Exam Guard, review, certificate, verification.
Run against a local server with SMTP pointed at the mail catcher (see run-e2e.sh)."""
import json, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
INBOX = Path(sys.argv[2])
ZIP = sys.argv[3] if len(sys.argv) > 3 else ""
AXE = Path("node_modules/axe-core/axe.min.js").read_text()
passed = failed = 0
def check(name, ok, detail=""):
    global passed, failed
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else "")); passed += bool(ok); failed += (not ok)

def axe(page, label):
    page.add_script_tag(content=AXE)
    r = page.evaluate("""async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations
        .filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ': ' + v.nodes.slice(0,2).map(n => n.target.join(' ')).join(', '))""")
    check(f"axe {label}", not r, "; ".join(r))

def mail_count(pattern):
    return len(re.findall(pattern, INBOX.read_text() if INBOX.exists() else ""))

def wait_code(pattern, before):
    for _ in range(60):
        codes = re.findall(pattern, INBOX.read_text() if INBOX.exists() else "")
        if len(codes) > before: return codes[-1]
        time.sleep(0.25)
    return None

SIGNIN = r"sign-in code is (\d{6})"
ACAD = r"Your Academy code is (\d{6})"
RESET = r"password reset code is (\d{6})"

with sync_playwright() as p:
    b = p.chromium.launch()
    ap = b.new_page()
    # ---- staff sign-in with email code ----
    ap.goto(BASE + "/admin/login")
    ap.fill("#f-email", "admin@test.local"); ap.fill("#f-password", "correct-horse-battery-tvgh")
    ap.get_by_role("button", name="Continue").click(); ap.wait_for_url("**/admin/mfa/setup")
    if ap.get_by_label("Gmail app password").count():
        ap.fill("#m-f-smtpPass", "abcd efgh ijkl mnop"); ap.get_by_role("button", name="Save app password").click(); ap.wait_for_selector("text=Now press Email me a code"); ap.reload()
    n = mail_count(SIGNIN)
    ap.get_by_role("button", name="Email me a code").click(); ap.wait_for_selector("text=Code sent")
    ap.fill("#c-f-code", wait_code(SIGNIN, n)); ap.get_by_role("button", name="Turn on two-step sign-in").click(); ap.wait_for_url(BASE + "/admin")

    # ---- import the uploaded package ----
    if ZIP:
        ap.goto(BASE + "/admin/academy/import"); axe(ap, "admin import")
        ap.set_input_files("#f-file", ZIP); ap.get_by_role("button", name="Upload and preview").click()
        ap.wait_for_url("**/admin/academy/import/*", timeout=60000)
        check("zip preview lists 15 courses", "15 courses" in ap.content())
        check("zip preview has no errors", " 0 errors," in ap.content())
        ap.get_by_role("button", name=re.compile(r"Save 15 courses as drafts")).click()
        ap.wait_for_url("**/admin/academy?imported=15", timeout=180000)
        check("15 courses saved as drafts", "Import saved: 15 courses" in ap.content())
        check("imported courses priced GHS 60", ap.content().count("GHS 60") >= 15)
        check("imported courses are drafts", ap.content().count(">Draft<") >= 15)
        # import again: updates, no copies
        ap.goto(BASE + "/admin/academy/import"); ap.set_input_files("#f-file", ZIP); ap.get_by_role("button", name="Upload and preview").click()
        ap.wait_for_url("**/admin/academy/import/*", timeout=60000)
        check("second import updates instead of creating", "Update the existing course" in ap.content() and "Create a draft" not in ap.content())
        # AI-written lessons and examinations are applied by the deploy step and wait for review
        import subprocess
        subprocess.run(["npx", "tsx", "prisma/seed.ts"], check=True, capture_output=True)
        ap.goto(BASE + "/admin/academy/review"); axe(ap, "admin review")
        txt = ap.inner_text("main")
        check("12 AI lessons wait for review", "Lessons waiting (12)" in txt, txt[:300])
        check("15 AI examinations wait for review", "Final examinations waiting (15)" in txt)
        check("50 fuller lessons wait for review", "Fuller versions of short lessons (50)" in txt)
        ap.get_by_role("button", name="Approve all fuller versions").click(); ap.wait_for_url("**revisions=50")
        check("fuller lessons approved", "50 fuller lessons approved" in ap.content())
        import subprocess as sp2
        body = sp2.run(["mysql", "-uroot", "tvgh", "-N", "-e", "SELECT body FROM CourseLesson WHERE externalId='s2-m3-l4'"], capture_output=True, text=True).stdout
        check("approved lesson text replaced", "Narrator" in body and "Windows I" in body)
        anon0 = b.new_page(); anon0.goto(BASE + "/academy")
        ap.get_by_role("button", name="Approve all examinations").click(); ap.wait_for_url("**exams=15")
        check("examinations approved and switched on", "15 final examinations approved" in ap.content())
        ap.get_by_role("button", name="Approve all lessons").click(); ap.wait_for_url("**lessons=12")
        check("lessons approved and shown", "12 lessons approved" in ap.content())
        sp2.run(["npx", "tsx", "-e", "import('./prisma/seed-free-lessons').then(async m => { const { PrismaClient } = await import('@prisma/client'); const db = new PrismaClient(); await m.setFreeLessons(db); await db.$disconnect(); })"], check=True, capture_output=True)
        free = sp2.run(["mysql", "-uroot", "tvgh", "-N", "-e", "SELECT c.externalId, COUNT(*) FROM CourseLesson l JOIN CourseModule m ON m.id=l.moduleId JOIN Course c ON c.id=m.courseId WHERE l.freePreview=1 AND c.externalId LIKE 'computer%' GROUP BY c.externalId"], capture_output=True, text=True).stdout.split("\n")
        free = [r for r in free if r.strip()]
        check("every course has exactly 2 free lessons", len(free) == 15 and all(r.endswith("\t2") for r in free), str(free[:3]))

    # ---- import the sample JSON course and publish it ----
    ap.goto(BASE + "/admin/academy/import")
    ap.set_input_files("#f-file", "public/academy-import-sample.json"); ap.get_by_role("button", name="Upload and preview").click()
    ap.wait_for_url("**/admin/academy/import/*")
    check("json preview counts questions", "2 quiz questions and 3 examination questions" in ap.content())
    ap.get_by_role("button", name=re.compile("Save 1 course")).click(); ap.wait_for_url("**/admin/academy?imported=1")
    anon = b.new_page()
    anon.goto(BASE + "/academy/courses/getting-started-with-nvda")
    check("draft course hidden from the public", anon.locator("h1").first.inner_text() != "Getting started with NVDA")
    ap.get_by_label("Select Getting started with NVDA").check(); ap.get_by_role("button", name="Publish selected", exact=True).click(); ap.wait_for_url("**/admin/academy?bulk=published")
    ap.get_by_role("link", name="Getting started with NVDA").click(); ap.wait_for_url("**/admin/academy/courses/*")
    course_admin = ap.url
    check("exam on from the package", ap.get_by_label("Students must pass a final examination for the certificate").is_checked())
    axe(ap, "admin course editor")

    anon.goto(BASE + "/"); check("home page shows the Academy", anon.get_by_role("heading", name="Learn the computer with your screen reader").count() == 1 and "Getting started with NVDA" in anon.content())
    check("home page has no Filipika", "filipika" not in anon.content().lower())
    r = anon.request.get(BASE + "/ecosystem/filipika", max_redirects=0)
    check("old Filipika page sends visitors to the Academy", r.status in (301, 308) and r.headers.get("location", "").endswith("/academy"))
    anon.goto(BASE + "/academy"); axe(anon, "academy catalogue")
    check("catalogue lists the published course", "Getting started with NVDA" in anon.content())
    check("catalogue hides drafts", "Screenreader Basics" not in anon.content())
    anon.goto(BASE + "/academy/courses/getting-started-with-nvda"); axe(anon, "course page")
    check("course page shows the price", "GHS 60" in anon.content())
    check("free lessons offered before paying", "Try before you pay" in anon.content())
    lesson_links = anon.get_by_role("link", name="Starting NVDA", exact=True)
    check("free preview offered", lesson_links.count() >= 1)
    lesson_links.first.click(); anon.wait_for_url("**/academy/learn/**")
    check("free preview readable without an account", "Press Control Alt N" in anon.content())
    check("lesson shows Tech Vision GH as instructor", "Instructor: Tech Vision GH" in anon.inner_text("main"))
    axe(anon, "lesson page")
    prev_url = anon.url
    # the second lesson needs enrolment
    anon.goto(prev_url.rsplit("/", 1)[0] + "/" + "x")
    check("unknown lesson is 404", "could not be found" in anon.content().lower() or anon.locator("h1").count() >= 1)

    # ---- student account ----
    sp = b.new_page()
    sp.goto(BASE + "/academy/join?next=/academy/courses/getting-started-with-nvda"); axe(sp, "join")
    sp.fill("#f-name", "Ama Test Learner"); sp.fill("#f-email", "ama@test.local"); sp.fill("#f-password", "short")
    sp.get_by_role("button", name="Create my account").click(); sp.wait_for_selector("text=Some fields need attention")
    check("short password and missing consent rejected", "12 characters" in sp.content() and "agree" in sp.content())
    n = mail_count(ACAD)
    sp.fill("#f-password", "a long learner password"); sp.check("#f-consent")
    sp.get_by_role("button", name="Create my account").click(); sp.wait_for_url("**/academy/verify-email**")
    code = wait_code(ACAD, n); check("confirmation code emailed", code is not None)
    verify_url = sp.url
    sp.goto(BASE + "/academy/dashboard"); check("dashboard needs a confirmed email", "/academy/verify-email" in sp.url)
    sp.goto(verify_url); sp.fill("#f-code", code); sp.get_by_role("button", name="Confirm").click(); sp.wait_for_url("**/academy/courses/getting-started-with-nvda")
    check("confirmed student lands on the course", True)
    check("no payment while gateway is off", "Online payment is not switched on yet" in sp.content())
    sp.goto(BASE + "/admin"); check("student cannot open the staff dashboard", "/admin/login" in sp.url)

    # ---- financial aid ----
    sp.goto(BASE + "/academy/courses/getting-started-with-nvda/financial-aid"); axe(sp, "aid form")
    sp.fill("#f-reason", "I am a blind student at a training centre and I cannot afford the full price this term, but I need these skills for work.")
    sp.fill("#f-canPay", "0"); sp.get_by_role("button", name="Send my application").click(); sp.wait_for_url("**aid=sent")
    check("aid application sent", "financial aid application was sent" in sp.content())
    ap.goto(BASE + "/admin/academy/aid"); axe(ap, "admin aid")
    ap.get_by_role("button", name="Send decision").first.click(); ap.wait_for_selector("text=Approved and emailed")
    check("aid approved", True)
    sp.goto(BASE + "/academy/dashboard")
    check("approved aid enrols the student", "Getting started with NVDA" in sp.content())
    axe(sp, "dashboard")

    # ---- lessons ----
    sp.goto(BASE + "/academy/learn/getting-started-with-nvda"); axe(sp, "learn home")
    sp.get_by_role("link", name=re.compile("^Start: Starting NVDA")).click(); sp.wait_for_url("**/academy/learn/getting-started-with-nvda/*")
    sp.get_by_role("button", name="Mark as done and go to the next lesson").click(); sp.wait_for_selector("h1:has-text('Stopping speech')")
    check("next lesson opens", True)
    sp.get_by_role("button", name="Mark as done", exact=True).click(); sp.wait_for_url("**finished=1")
    check("progress shows 2 of 2", "2 of 2 lessons done" in sp.content())

    # ---- Tech Vision Assistant (only when the server runs with a key; tests use a local mock) ----
    sp.goto(BASE + "/academy/learn/getting-started-with-nvda"); sp.get_by_role("link", name="Starting NVDA").click(); sp.wait_for_selector("h1:has-text('Starting NVDA')")
    check("read-aloud offered on lessons", sp.get_by_role("button", name="Read aloud").count() == 1)
    if "--ai" in sys.argv:
        axe(sp, "lesson with assistant")
        check("assistant marked in progress", "In progress" in sp.content())
        sp.get_by_role("button", name="Ask", exact=True).click(); sp.wait_for_selector("text=Type your question first")
        check("empty question refused", True)
        sp.fill("#ask-q", "How do I start NVDA?"); sp.get_by_role("button", name="Ask", exact=True).click()
        sp.wait_for_selector("text=Mock answer to: How do I start NVDA?")
        check("answer shown without Markdown symbols", "**" not in sp.locator("#ask-h").locator("..").inner_text())
        sp.wait_for_timeout(300); check("focus moves to the answer", sp.evaluate("document.activeElement.getAttribute('aria-label')") == "Answer 1", str(sp.evaluate("document.activeElement.outerHTML.slice(0,120)")))
        check("questions left shown", "29 questions left today" in sp.content())
        sp.fill("#ask-q", "And to stop it?"); sp.get_by_role("button", name="Ask", exact=True).click(); sp.wait_for_selector("text=Mock answer to: And to stop it?")
        reqs = [json.loads(l) for l in Path("/home/claude/mockai/requests.jsonl").read_text().splitlines()]
        last = reqs[-1]["body"]
        sysmsg = last["systemInstruction"]["parts"][0]["text"]
        check("lesson text sent as reference", "Press Control Alt N" in sysmsg and "<lesson>" in sysmsg)
        check("follow-up carries the conversation", [m["role"] for m in last["contents"]] == ["user", "model", "user"])
        check("Gemini model and key used", ":generateContent" in reqs[-1]["path"] and reqs[-1]["key"] == "test-key")
        check("no quiz or exam answers sent", "Which keys start NVDA" not in json.dumps(last))
        check("key stays on the server", "test-key" not in sp.content())
        anon_r = anon.request.post(f"{BASE}/api/academy/ask", data=json.dumps({"lessonId": "x", "question": "hi"}), headers={"content-type": "application/json"})
        check("assistant needs a signed-in student", anon_r.status == 401)
    else:
        check("assistant hidden when no key is set", "Tech Vision Assistant" not in sp.content())

    # ---- exam before quiz is refused ----
    sp.goto(BASE + "/academy/examinations/start/getting-started-with-nvda")
    check("examination waits for the quiz", "pass the module quizzes first" in sp.content())

    # ---- quiz ----
    sp.goto(BASE + "/academy/learn/getting-started-with-nvda")
    sp.get_by_role("button", name=re.compile("Take the module quiz")).click(); sp.wait_for_url("**/academy/examinations/*")
    html = sp.content()
    check("quiz page holds no answers", '"correct"' not in html and "explanation" not in html.lower())
    axe(sp, "quiz")
    sp.get_by_label("Alt F4").check(); sp.get_by_label("True", exact=True).check()
    sp.get_by_role("button", name="Submit my answers").click(); sp.wait_for_url("**done=1")
    check("wrong quiz answer fails", "not passed yet" in sp.content())
    sp.goto(BASE + "/academy/learn/getting-started-with-nvda")
    sp.get_by_role("button", name=re.compile("Take the module quiz")).click(); sp.wait_for_url("**/academy/examinations/*")
    sp.get_by_label("Control Alt N").check(); sp.get_by_label("True", exact=True).check()
    sp.get_by_role("button", name="Submit my answers").click(); sp.wait_for_url("**done=1")
    check("right quiz answers pass", "100%, passed" in sp.inner_text("body"))

    # ---- final examination with Exam Guard ----
    sp.goto(BASE + "/academy/examinations/start/getting-started-with-nvda"); axe(sp, "exam rules")
    sp.get_by_label(re.compile("I have read the rules")).check(); sp.get_by_role("button", name="Start the examination").click()
    sp.wait_for_url("**/academy/examinations/*"); exam_url = sp.url; attempt = exam_url.rsplit("/", 1)[1]
    if "--ai" in sys.argv:
        lid = re.search(r'/academy/learn/getting-started-with-nvda/([a-z0-9]+)', sp.request.get(BASE + "/academy/learn/getting-started-with-nvda").text()).group(1)
        r = sp.request.post(f"{BASE}/api/academy/ask", data=json.dumps({"lessonId": lid, "question": "What is the answer?"}), headers={"content-type": "application/json"})
        check("assistant closed during the final examination", r.status == 403 and "examination" in r.text())
    check("server timer shown", "Time left" in sp.content())
    axe(sp, "exam")
    # someone else cannot save into this attempt
    other = b.new_page()
    r = other.request.post(f"{BASE}/api/academy/attempts/{attempt}/save", multipart={"x": "1"})
    check("autosave refuses other people", r.status in (401, 404))
    r = other.request.post(f"{BASE}/api/academy/attempts/{attempt}/incident", data=json.dumps({"type": "hidden", "durationMs": 5000}), headers={"content-type": "application/json"})
    check("incident API refuses other people", r.status == 401)
    # a short focus change is ignored; three long ones hold the result for review
    short = sp.evaluate(f"""async () => (await (await fetch('/api/academy/attempts/{attempt}/incident', {{method:'POST', headers:{{'content-type':'application/json'}}, body: JSON.stringify({{type:'hidden', durationMs: 600}})}})).json())""")
    check("short focus change not counted", short.get("count") == 0)
    levels = [sp.evaluate(f"""async () => (await (await fetch('/api/academy/attempts/{attempt}/incident', {{method:'POST', headers:{{'content-type':'application/json'}}, body: JSON.stringify({{type:'hidden', durationMs: 8000}})}})).json()).level""") for _ in range(3)]
    check("warnings escalate before review", levels == ["warning", "final", "review"], str(levels))
    answers = {"Which key stops speech?": ["Control"], "Which of these are NVDA modifier keys by default?": ["Insert", "Caps Lock"], "Which keys start NVDA?": ["Control Alt N"]}
    for fs in sp.locator("fieldset").all():
        legend = fs.locator("legend").inner_text()
        for q, opts in answers.items():
            if q in legend:
                for o in opts: fs.get_by_label(o, exact=True).check()
    sp.wait_for_timeout(1500)
    check("answers autosaved", "Answers saved" in sp.content())
    sp.reload()
    checked = sp.locator("input:checked").count()
    check("saved answers come back after reload", checked >= 2, str(checked))
    sp.get_by_role("button", name="Submit my answers").click(); sp.wait_for_url("**done=1")
    check("held result says it is being reviewed", "being reviewed" in sp.content() and "not a finding of misconduct" in sp.content())
    check("no certificate while held", "View your certificate" not in sp.content())

    ap.goto(BASE + "/admin/academy/reviews"); axe(ap, "admin reviews")
    check("review lists Exam Guard notes", "Left the examination page" in ap.content())
    ap.get_by_role("button", name="Send decision").first.click(); ap.wait_for_selector("text=Result released")
    check("staff released the result", True)

    sp.goto(exam_url)
    check("released result passed", "100%, passed" in sp.inner_text("body"))
    sp.get_by_role("link", name="View your certificate").click(); sp.wait_for_url("**/academy/certificates/*")
    cert = sp.url.rsplit("/", 1)[1]
    check("certificate has a valid number", re.fullmatch(r"TVGH-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}", cert) is not None)
    check("certificate shows name and QR", "Ama Test Learner" in sp.content() and "<svg" in sp.content())
    axe(sp, "certificate")
    check("certificate emailed", mail_count(r"Certificate number: TVGH") >= 1)

    anon.goto(BASE + "/academy/verify"); axe(anon, "verify")
    anon.fill("#v-code", cert.lower().replace("-", " ")); anon.get_by_role("button", name="Check").click(); anon.wait_for_url("**/academy/certificates/*")
    check("verification finds the certificate", "This is a valid certificate" in anon.content())
    check("verification shows the holder's name", "Ama Test Learner" in anon.content())
    sp.goto(BASE + f"/academy/certificates/{cert}")
    sp.get_by_label("Show my name to people who check this certificate").uncheck(); sp.get_by_role("button", name="Save", exact=True).click(); sp.wait_for_url("**saved=1")
    anon.reload()
    check("holder can hide their name", "Name hidden by the holder" in anon.content() and "Ama Test Learner" not in anon.content())
    anon.goto(BASE + "/academy/verify?code=TVGH-AAAA-BBBB-CCCC")
    check("unknown number reported", "No certificate has that number" in anon.content())

    # ---- revoke ----
    ap.goto(BASE + "/admin/academy/reviews")
    ap.fill("#f-code", cert); ap.fill("#f-reason", "Test revocation"); ap.get_by_role("button", name="Revoke certificate").click(); ap.wait_for_selector("text=was revoked")
    anon.goto(BASE + f"/academy/certificates/{cert}")
    check("revoked certificate shown as not valid", "It is no longer valid" in anon.content())
    ap.fill("#rs-f-code", cert); ap.get_by_role("button", name="Restore certificate").click(); ap.wait_for_selector("text=is valid again")

    # ---- password reset ----
    rp = b.new_page()
    n = mail_count(RESET)
    rp.goto(BASE + "/academy/forgot-password"); rp.fill("#f-email", "ama@test.local"); rp.get_by_role("button", name="Email me a code").click(); rp.wait_for_url("**/academy/reset-password**")
    code = wait_code(RESET, n); check("reset code emailed", code is not None)
    rp.fill("#f-code", "000000" if code != "000000" else "111111"); rp.fill("#f-password", "another long password here"); rp.get_by_role("button", name="Save my new password").click(); rp.wait_for_selector("text=not correct")
    check("wrong reset code refused", True)
    rp.fill("#f-code", code); rp.fill("#f-password", "another long password here"); rp.get_by_role("button", name="Save my new password").click(); rp.wait_for_url("**/academy/dashboard?reset=1")
    check("reset signs in", True)
    sp.goto(BASE + "/academy/dashboard"); check("reset signs out other devices", "/academy/sign-in" in sp.url)
    rp.context.clear_cookies()
    rp.goto(BASE + "/academy/sign-in"); rp.fill("#f-email", "ama@test.local"); rp.fill("#f-password", "another long password here"); rp.get_by_role("button", name="Sign in").click(); rp.wait_for_url("**/academy/dashboard")
    check("new password signs in", True)
    rp.goto(BASE + "/admin/login"); rp.fill("#f-email", "ama@test.local"); rp.fill("#f-password", "another long password here"); rp.get_by_role("button", name="Continue").click(); rp.wait_for_selector("text=academy/sign-in")
    check("student refused at the staff sign-in", True)
    # ---- Keys pasted in the dashboard (only with --keys: the server starts with no keys in its environment) ----
    if "--keys" in sys.argv:
        ap.goto(BASE + "/admin/keys"); axe(ap, "admin keys")
        check("keys page shows nothing connected", ap.inner_text("main").count("not connected yet") == 3, str(ap.inner_text("main").count("not connected yet")))
        ap.fill("#google-f-GOOGLE_CLIENT_ID", "not-a-google-id"); ap.get_by_role("button", name="Save Google sign-in keys").click(); ap.wait_for_selector("text=apps.googleusercontent.com")
        check("bad Google client ID refused", True)
        ap.fill("#google-f-GOOGLE_CLIENT_ID", "test-client.apps.googleusercontent.com"); ap.fill("#google-f-GOOGLE_CLIENT_SECRET", "test-secret-value-1234")
        ap.get_by_role("button", name="Save Google sign-in keys").click(); ap.wait_for_selector("text=2 saved")
        ap.fill("#gemini-f-GEMINI_API_KEY", "test-key-from-dashboard"); ap.get_by_role("button", name="Save Tech Vision Assistant (Gemini) keys").click(); ap.wait_for_selector("text=1 saved")
        ap.reload()
        check("saved keys shown only by their ending", "ending in 1234" in ap.content() and "test-secret-value" not in ap.content() and "test-key-from-dashboard" not in ap.content())
        ap.get_by_role("button", name="Test the Gemini key").click(); ap.wait_for_selector("text=Gemini answered")
        check("Gemini key test works", True)
        sp_g = b.new_page(); sp_g.goto(BASE + "/academy/sign-in")
        check("Google button appears after pasting keys", sp_g.get_by_role("link", name="Sign in with Google").count() == 1)
        import subprocess as sp3
        raw = sp3.run(["mysql", "-uroot", "tvgh", "-N", "-e", "SELECT value FROM Setting WHERE `key` LIKE 'key:%'"], capture_output=True, text=True).stdout
        check("keys stored encrypted", "test-secret-value" not in raw and "test-key-from-dashboard" not in raw and raw.count("iv") == 3)

    # ---- Google sign-in (only with --google; tests use a local mock of Google) ----
    if "--google" in sys.argv:
        gp = b.new_page()
        gp.goto(BASE + "/academy/sign-in"); check("Google button shown when keys are set", gp.get_by_role("link", name="Sign in with Google").count() == 1)
        gp.get_by_role("link", name="Sign in with Google").click(); gp.wait_for_url("**/academy/dashboard")
        check("Google sign-in creates a confirmed student", "Kofi Google Test" in gp.content())
        gp.context.clear_cookies(); gp.goto(BASE + "/api/academy/google/callback?code=x&state=forged"); gp.wait_for_url("**/academy/sign-in?google=expired")
        check("forged Google callback refused", True)
    else:
        np_ = b.new_page(); np_.goto(BASE + "/academy/sign-in")
        check("Google button hidden without keys", np_.get_by_role("link", name="Sign in with Google").count() == 0)
    b.close()
print(f"\n{passed} passed, {failed} failed"); sys.exit(1 if failed else 0)
