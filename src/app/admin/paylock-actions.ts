"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { createSite, fieldErrors, issueApiKey, managedCompany, recordFee, recordManualPayment, updateSiteSettings } from "@/lib/paylock/ops";
import { readSettingsForm, readSiteForm } from "@/lib/paylock/forms";
import type { AdminState } from "./actions";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const money = (n: number) => n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Admin only: add a company that will use PayLock. */
export async function addCompanyAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const p = z.object({
    name: z.string().trim().min(1, "Enter the company name").max(120),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Use 2 to 40 lowercase letters, numbers or hyphens"),
    email: z.email("Enter a valid email address"),
    phone: z.string().trim().max(30),
    plan: z.enum(["MANAGED", "OWN_GATEWAY"]),
    monthlyFee: z.coerce.number().min(0, "Enter 0 or more").max(1_000_000),
  }).safeParse({ name: str(fd, "name"), slug: str(fd, "slug"), email: str(fd, "email"), phone: str(fd, "phone"), plan: str(fd, "plan"), monthlyFee: str(fd, "monthlyFee") || "0" });
  if (!p.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(p.error), values: Object.fromEntries(fd.entries()) as Record<string, string> };
  if (await db.paylockAgency.findUnique({ where: { slug: p.data.slug } })) return { ok: false, message: "That short name is taken.", errors: { slug: "Already used by another company" } };
  const a = await db.paylockAgency.create({ data: p.data });
  await audit(s.userId, "paylock.company_add", "paylockAgency", a.id, `${a.name} ${a.plan}`);
  revalidatePath("/admin/paylock");
  return { ok: true, message: `${a.name} was added. Open it to issue an API key${a.plan === "OWN_GATEWAY" ? " and record the first monthly fee" : ""}.` };
}

/** Admin only: a company paid its monthly fee. */
export async function recordFeeAction(agencyId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const p = z.object({
    amount: z.coerce.number().positive("Enter the amount received").max(10_000_000),
    months: z.coerce.number().int().min(1, "1 to 24").max(24, "1 to 24"),
    method: z.enum(["momo", "bank", "cash", "bridge"]),
    reference: z.string().trim().max(80),
  }).safeParse({ amount: str(fd, "amount"), months: str(fd, "months") || "1", method: str(fd, "method"), reference: str(fd, "reference") });
  if (!p.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(p.error) };
  const to = await recordFee(agencyId, p.data.amount, p.data.months, p.data.method, p.data.reference);
  await audit(s.userId, "paylock.fee_recorded", "paylockAgency", agencyId, `GHS ${money(p.data.amount)} for ${p.data.months} month(s)`);
  revalidatePath("/admin/paylock");
  return { ok: true, message: `Recorded. Paid up to ${to.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.` };
}

/** Admin only: new API key, shown once. */
export async function issueKeyAction(agencyId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  if (fd.get("confirm") !== "on") return { ok: false, message: "Tick the box to confirm the old key will stop working.", errors: { confirm: "Please confirm" } };
  const key = await issueApiKey(agencyId);
  await audit(s.userId, "paylock.api_key_issued", "paylockAgency", agencyId);
  const co = await db.paylockAgency.findUnique({ where: { id: agencyId } });
  if (co) { const { securityNotice } = await import("@/lib/paylock/company"); await securityNotice(co, "Tech Vision GH created a new PayLock API key for you; the old one stopped working"); }
  return { ok: true, message: `New API key, shown only this once. Copy it now and give it to the company privately: ${key}` };
}

/** Admin only: which client portal account runs this company's dashboard. */
export async function setOwnerAction(agencyId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const email = str(fd, "ownerEmail").toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.role !== "CLIENT") return { ok: false, message: "No client account with that email. Create one in Users and permissions first, with the Client role.", errors: { ownerEmail: "No client account found" } };
  await db.paylockAgency.update({ where: { id: agencyId }, data: { ownerUserId: user.id } });
  await audit(s.userId, "paylock.owner_set", "paylockAgency", agencyId, email);
  revalidatePath("/admin/paylock");
  return { ok: true, message: `${user.name} can now open PayLock in the client portal.` };
}

export async function addSiteAction(agencyId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireStaff();
  const r = readSiteForm(fd);
  if (!r.ok) return { ok: false, message: "Please correct the highlighted fields.", errors: r.errors, values: r.values };
  const site = await createSite(agencyId, r.site, r.instalments).catch((e: Error) => { if (e.message === "SITE_LIMIT") return null; throw e; });
  if (!site) return { ok: false, message: "This account has reached its limit of 1,000 websites. Contact Tech Vision GH." };
  await audit(s.userId, "paylock.site_add", "paylockSite", site.id, site.name);
  revalidatePath("/admin/paylock");
  return { ok: true, message: `${site.name} was added with ${site.instalments.length} instalments. Open it to copy the code for the website.` };
}

export async function siteSettingsAction(agencyId: string, siteKey: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireStaff();
  const p = readSettingsForm(fd);
  if (!p.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(p.error) };
  if (!(await updateSiteSettings(agencyId, siteKey, p.data))) return { ok: false, message: "That website was not found." };
  await audit(s.userId, "paylock.site_settings", "paylockSite", siteKey, p.data.override);
  revalidatePath("/admin/paylock");
  return { ok: true, message: "Saved. The website follows the new settings on its next page load." };
}

export async function manualPaymentAction(agencyId: string, siteKey: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const amount = Number(str(fd, "amount").replace(/[^0-9.]/g, ""));
  if (!(amount > 0)) return { ok: false, message: "Enter the amount received.", errors: { amount: "Enter an amount above zero" } };
  const ref = await recordManualPayment(agencyId, siteKey, amount);
  if (!ref) return { ok: false, message: "That website was not found." };
  await audit(s.userId, "paylock.manual_payment", "paylockSite", siteKey, `GHS ${money(amount)} ${ref}`);
  revalidatePath("/admin/paylock");
  return { ok: true, message: `GHS ${money(amount)} recorded (reference ${ref}).` };
}

/** Admin only: send any reminders that are due now (the daily job does this too). */
export async function runRemindersAction(): Promise<AdminState> {
  const s = await requireAdmin();
  const { runReminders } = await import("@/lib/paylock/reminders");
  const { runWatch } = await import("@/lib/paylock/watcher");
  const w = await runWatch();
  const r = await runReminders();
  await audit(s.userId, "paylock.reminders_run", "paylock", "", `${r.sent} sent, ${r.failed} failed`);
  const watchNote = ` Checked ${w.scanned} websites for the PayLock code${w.missing.length ? `; code missing on ${w.missing.join(", ")}` : ""}${w.restored.length ? `; code back on ${w.restored.join(", ")}` : ""}.`;
  return { ok: r.failed === 0 && w.missing.length === 0, message: (r.sent + r.failed === 0 ? "No reminders were due." : `${r.sent} sent, ${r.failed} could not be sent and will be tried again next time.${r.details.length ? " " + r.details.slice(0, 10).join("; ") + "." : ""}`) + watchNote };
}

/** Admin only: turn a project request into a PayLock instalment plan, paid to Tech Vision GH. */
export async function enquiryPlanAction(enquiryId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const e = await db.enquiry.findUnique({ where: { id: enquiryId } });
  if (!e) return { ok: false, message: "That request was not found." };
  if (await db.paylockSite.findFirst({ where: { enquiryId } })) return { ok: false, message: "This request already has an instalment plan." };
  const form = new FormData();
  for (const [k, v] of fd.entries()) form.set(k, v);
  const who = e.businessName || e.name;
  form.set("name", `${e.projectType} for ${who}`.slice(0, 120));
  form.set("clientName", who.slice(0, 120));
  form.set("clientEmail", e.email);
  form.set("clientPhone", e.phone);
  form.set("mode", "build");
  const r = readSiteForm(form);
  if (!r.ok) return { ok: false, message: "Please correct the highlighted fields.", errors: r.errors, values: r.values };
  const company = await managedCompany();
  const site = await createSite(company.id, r.site, r.instalments, enquiryId).catch((e: Error) => { if (e.message === "SITE_LIMIT") return null; throw e; });
  if (!site) return { ok: false, message: "This account has reached its limit of 1,000 websites. Contact Tech Vision GH." };
  await audit(s.userId, "paylock.plan_from_enquiry", "enquiry", enquiryId, site.siteKey);
  // No page refresh here, so the confirmation stays in focus; the plan summary shows on the next visit.
  return { ok: true, message: `Instalment plan created with ${site.instalments.length} payments. The client sees it in their portal, and reminders start automatically. Reload this page for the link to the plan and the code for the website.` };
}

/** Admin only: the monthly fee new companies pay when they sign up. Existing companies keep theirs. */
export async function setSignupFeeAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const amount = Number(str(fd, "fee").replace(/[^0-9.]/g, ""));
  if (!(amount >= 1 && amount <= 100_000)) return { ok: false, message: "Enter a fee between 1 and 100,000 cedis.", errors: { fee: "Enter an amount" } };
  const { setSignupFee } = await import("@/lib/paylock/signup");
  await setSignupFee(amount);
  await audit(s.userId, "paylock.signup_fee", "setting", "paylock:monthlyFee", String(amount));
  return { ok: true, message: `New companies now pay GHS ${money(amount)} a month. Companies already signed up keep their current fee.` };
}

/** Admin only: switch a company off (for abuse) or back on. Its clients' websites are never locked by this. */
export async function toggleCompanyAction(agencyId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const on = str(fd, "active") === "on";
  const a = await db.paylockAgency.update({ where: { id: agencyId }, data: { active: on } });
  await audit(s.userId, on ? "paylock.company_on" : "paylock.company_off", "paylockAgency", agencyId, a.name);
  revalidatePath("/admin/paylock");
  return { ok: true, message: on ? `${a.name} is switched on.` : `${a.name} is switched off. Its dashboard and API stop working; its clients' websites stay online.` };
}

/** Admin only: Moolre text message key and sender name. The key is stored encrypted and never shown again. */
export async function saveSmsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const key = str(fd, "vasKey");
  const sender = str(fd, "sender");
  const remove = fd.get("remove") === "on";
  if (!/^[A-Za-z0-9 ]{3,11}$/.test(sender)) return { ok: false, message: "The sender name must be 3 to 11 letters or numbers, as approved by Moolre.", errors: { sender: "3 to 11 letters or numbers" }, values: { sender } };
  if (key && !/^[\x21-\x7e]{8,300}$/.test(key)) return { ok: false, message: "That does not look like a Moolre key. Paste it again, with no spaces.", errors: { vasKey: "Paste the key from Moolre" }, values: { sender } };
  const { saveSmsSetting } = await import("@/lib/paylock/channels");
  await saveSmsSetting({ key: key || undefined, sender, remove });
  await audit(s.userId, remove ? "paylock.sms_key_removed" : key ? "paylock.sms_key_saved" : "paylock.sms_sender_saved", "setting", "paylock:sms", sender);
  revalidatePath("/admin/paylock");
  return { ok: true, message: remove ? "The Moolre key was removed. Text messages are off." : key ? `Saved. Text messages are on, sent as ${sender}. Send yourself a test below.` : `Sender name saved: ${sender}.`, values: { sender } };
}

/** Admin only: send one test text message, to check the key and sender name. */
export async function testSmsAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireAdmin();
  const { rateLimit } = await import("@/lib/security");
  if (!(await rateLimit(`paylock-smstest:${s.userId}`, 5, 3600))) return { ok: false, message: "Five test messages an hour at most. Try again later." };
  const phone = str(fd, "phone");
  const { intlGh, sendSms } = await import("@/lib/paylock/channels");
  if (!intlGh(phone)) return { ok: false, message: "Enter a Ghana mobile number, such as 024 123 4567.", errors: { phone: "Ghana mobile number" }, values: { phone } };
  const r = await sendSms(phone, "Test from PayLock at Tech Vision GH. Text message reminders are working.", `pltest-${Date.now()}`);
  await audit(s.userId, "paylock.sms_test", "setting", "paylock:sms", r.ok ? "sent" : "failed");
  return r.ok ? { ok: true, message: "Sent. It should arrive within a minute.", values: { phone } } : { ok: false, message: `Moolre did not accept it. Their answer: ${r.reply.slice(0, 200)}`, values: { phone } };
}
