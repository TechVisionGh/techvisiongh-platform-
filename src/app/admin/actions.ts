"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { createSession, destroySession, getSession, hashPassword, isStaff, passwordProblems, requireAdmin, requireStaff, verifyLogin } from "@/lib/auth";
import { rateLimit, safeEqual } from "@/lib/security";
import { getResource } from "@/lib/admin/resources";
import { parseForm } from "@/lib/admin/form";
import { syncGithubReleases } from "@/lib/github";
import { LEGAL_TITLES, type LegalKey } from "@/lib/legal";
import { DEFAULT_SETTINGS, getSettings, type SiteSettings } from "@/lib/site";
import { notify, saveSmtpPassword } from "@/lib/mail";
import { EMAIL_CODE_MESSAGES, checkEmailCode, emailConfigured, sendEmailCode } from "@/lib/email-code";
import { storeUploads } from "@/lib/uploads";
import { removeMediaFile, storeMedia } from "@/lib/media";
import { submitIndexNow } from "@/lib/indexnow";
import sitemap from "@/app/sitemap";

export type AdminState = { ok: boolean; message: string; errors?: Record<string, string>; values?: Record<string, string> };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const delegate = (model: string) => (db as any)[model] as {
  findUnique: (a: unknown) => Promise<Record<string, unknown> | null>;
  create: (a: unknown) => Promise<{ id: string }>;
  update: (a: unknown) => Promise<{ id: string }>;
  delete: (a: unknown) => Promise<unknown>;
};

// ---------------- Authentication ----------------

export async function loginAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const email = String(fd.get("email") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const portal = fd.get("portal") === "1";
  if (!(await rateLimit("login", 10, 900))) return { ok: false, message: "Too many sign-in attempts. Wait 15 minutes and try again." };
  if (!email || !password) return { ok: false, message: "Enter your email address and password.", values: { email } };
  const res = await verifyLogin(email, password);
  if (!res.ok) {
    await audit(null, "login.failed", "user", "", email.slice(0, 120));
    return {
      ok: false,
      message: res.reason === "locked" ? "This account is locked for 15 minutes after repeated failed attempts." : "The email address or password is not correct.",
      values: { email },
    };
  }
  const staff = isStaff(res.user.role);
  if (res.user.role === "LEARNER") return { ok: false, message: "Academy student accounts sign in at techvisiongh.com/academy/sign-in.", values: { email } };
  if (portal && staff) return { ok: false, message: "Staff accounts sign in at the dashboard.", values: { email } };
  if (!portal && !staff) return { ok: false, message: "Client accounts sign in at the client portal.", values: { email } };
  const created = await createSession(res.user.id, false);
  await audit(res.user.id, "login.password_ok", "user", res.user.id);
  if (!staff) redirect("/portal");
  if (!res.user.mfaEnabled) redirect("/admin/mfa/setup");
  const sent = await sendEmailCode(created, res.user.email);
  redirect(sent === "sent" ? "/admin/mfa?sent=1" : "/admin/mfa");
}

export async function mfaVerifyAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!(await rateLimit("mfa", 10, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes." };
  const code = String(fd.get("code") ?? "");
  const result = await checkEmailCode(session, code);
  if (result !== "ok") {
    await audit(session.userId, "mfa.failed", "user", session.userId, "email");
    return { ok: false, message: EMAIL_CODE_MESSAGES[result] };
  }
  await db.session.update({ where: { id: session.id }, data: { mfaPassed: true } });
  await audit(session.userId, "login.success", "user", session.userId);
  redirect("/admin");
}

/** Sends (or re-sends) an email sign-in code: at sign-in, or while setting up email as the second step. */
export async function sendEmailCodeAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await getSession();
  if (!session || !isStaff(session.user.role)) redirect("/admin/login");
  if (session.mfaPassed && session.user.mfaEnabled) redirect("/admin");
  const forSetup = fd.get("purpose") === "setup";
  if (forSetup ? session.user.mfaEnabled : !session.user.mfaEnabled) redirect("/admin/mfa");
  if (!(await rateLimit("mfa-email", 6, 900))) return { ok: false, message: "Too many codes requested. Wait 15 minutes." };
  const result = await sendEmailCode(session, session.user.email);
  if (result !== "sent") return { ok: false, message: EMAIL_CODE_MESSAGES[result] };
  await audit(session.userId, forSetup ? "mfa.email_setup_code" : "mfa.email_code", "user", session.userId);
  return { ok: true, message: "Code sent. Check your inbox, and your spam folder if it has not arrived within a minute." };
}

export async function mfaConfirmEmailSetupAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await getSession();
  if (!session || !isStaff(session.user.role)) redirect("/admin/login");
  if (session.user.mfaEnabled) redirect("/admin/mfa");
  if (!(await rateLimit("mfa", 10, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes." };
  const result = await checkEmailCode(session, String(fd.get("code") ?? ""));
  if (result !== "ok") return { ok: false, message: EMAIL_CODE_MESSAGES[result] };
  await db.user.update({ where: { id: session.userId }, data: { mfaEnabled: true, mfaMethod: "email" } });
  await db.session.update({ where: { id: session.id }, data: { mfaPassed: true } });
  await audit(session.userId, "mfa.enabled", "user", session.userId, "email");
  redirect("/admin");
}

/**
 * Saves the Gmail app password used to send email. Allowed for a fully signed-in administrator, or, while email is
 * not working yet, for a staff member who has just passed the password step, so the first sign-in can be completed.
 * Codes always go to the account's own address, so this cannot redirect them.
 */
export async function saveMailPasswordAction(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await getSession();
  if (!session || !isStaff(session.user.role)) redirect("/admin/login");
  const full = session.mfaPassed && session.user.mfaEnabled;
  if (full ? session.user.role !== "ADMIN" : await emailConfigured()) return { ok: false, message: "Only an administrator can change this." };
  if (!(await rateLimit("mail-pass", 5, 900))) return { ok: false, message: "Too many attempts. Wait 15 minutes." };
  const pass = String(fd.get("smtpPass") ?? "").replace(/\s+/g, "");
  if (pass.length < 8 || pass.length > 100) return { ok: false, message: "Some fields need attention.", errors: { smtpPass: "Paste the 16-letter app password from Google." } };
  await saveSmtpPassword(pass);
  await audit(session.userId, "settings.mail_password", "setting", "mail:smtpPass");
  if (!full) return { ok: true, message: "Saved. Now press Email me a code." };
  const ok = await notify("Tech Vision GH: email is working", "This test message confirms the website can send email.", session.user.email);
  revalidatePath("/admin/settings");
  return ok
    ? { ok: true, message: `Saved. A test email was sent to ${session.user.email}.` }
    : { ok: false, message: "Saved, but the test email could not be sent. Check the app password and try again." };
}

export async function logoutAction() {
  const s = await getSession();
  if (s) await audit(s.userId, "logout", "user", s.userId);
  await destroySession();
  redirect(s && !isStaff(s.user.role) ? "/portal/login" : "/admin/login");
}

// ---------------- Generic content editing ----------------

export async function saveResource(resourceKey: string, id: string | null, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const res = getResource(resourceKey);
  if (!res) return { ok: false, message: "Unknown content type." };
  const { data, errors, values } = parseForm(res, fd);
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values };

  const d = delegate(res.model);
  try {
    let savedId: string;
    let wasPublic = false;
    if (id) {
      const before = await d.findUnique({ where: { id } });
      if (!before) return { ok: false, message: "This item no longer exists." };
      wasPublic = isPublic(before);
      await db.revision.create({ data: { entity: res.model, entityId: id, data: JSON.parse(JSON.stringify(before)), userId: session.userId } });
      savedId = (await d.update({ where: { id }, data })).id;
      await audit(session.userId, "content.update", res.model, id, String(data[res.titleField] ?? ""));
    } else {
      savedId = (await d.create({ data: withDefaults(res.model, data) })).id;
      await audit(session.userId, "content.create", res.model, savedId, String(data[res.titleField] ?? ""));
    }
    revalidatePath("/", "layout");
    const saved = await d.findUnique({ where: { id: savedId } });
    if (res.publicPath && saved && (isPublic(saved) || wasPublic)) {
      const path = res.publicPath(saved);
      after(() => submitIndexNow([path, listingPath(path)], `${res.model} saved`));
    }
    if (!id) redirect(`/admin/r/${res.key}/${savedId}?saved=1`);
    return { ok: true, message: "Saved.", values };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = String((err.meta?.target as string[] | string | undefined) ?? "");
      const field = target.includes("slug") ? "slug" : target.includes("fromPath") ? "fromPath" : "version";
      return { ok: false, message: "Some fields need attention.", errors: { [field]: "This value is already used by another item." }, values };
    }
    throw err;
  }
}

/** Visible to the public: published (and, for projects, not confidential). Items without a published flag count as public. */
function isPublic(r: Record<string, unknown>) {
  if (r.confidential === true) return false;
  return !("published" in r) || r.published === true;
}

/** The listing page a detail page belongs to, so it is re-crawled too. */
function listingPath(path: string | null) {
  if (!path) return null;
  const parts = path.split("/").filter(Boolean);
  return parts.length > 1 ? `/${parts.slice(0, -1).join("/")}` : null;
}

function withDefaults(model: string, data: Record<string, unknown>) {
  if (model === "project") return { technologies: [], features: [], gallery: [], ...data };
  if (model === "business") return { capabilities: [], ...data };
  if (model === "service") return { deliverables: [], process: [], ...data };
  return data;
}

export async function deleteResource(resourceKey: string, id: string) {
  const session = await requireAdmin();
  const res = getResource(resourceKey);
  if (!res) return;
  const d = delegate(res.model);
  const before = await d.findUnique({ where: { id } });
  if (!before) redirect(`/admin/r/${res.key}`);
  await db.revision.create({ data: { entity: res.model, entityId: id, data: JSON.parse(JSON.stringify(before)), userId: session.userId } });
  await d.delete({ where: { id } });
  await audit(session.userId, "content.delete", res.model, id, String(before[res.titleField] ?? ""));
  revalidatePath("/", "layout");
  if (res.publicPath && isPublic(before)) {
    const path = res.publicPath(before);
    after(() => submitIndexNow([path, listingPath(path)], `${res.model} deleted`));
  }
  redirect(`/admin/r/${res.key}?deleted=1`);
}

/** Restores an earlier version. The current version is saved as a revision first, so this can be undone. */
export async function restoreRevision(resourceKey: string, revisionId: string) {
  const session = await requireStaff();
  const res = getResource(resourceKey);
  const rev = await db.revision.findUnique({ where: { id: revisionId } });
  if (!res || !rev || rev.entity !== res.model) return;
  const d = delegate(res.model);
  const current = await d.findUnique({ where: { id: rev.entityId } });
  const old = rev.data as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  for (const f of res.fields) {
    if (!(f.name in old)) continue;
    const v = old[f.name];
    data[f.name] = (f.type === "date" || f.type === "datetime") && typeof v === "string" ? new Date(v) : v;
  }
  if (current) {
    await db.revision.create({ data: { entity: res.model, entityId: rev.entityId, data: JSON.parse(JSON.stringify(current)), userId: session.userId } });
    await d.update({ where: { id: rev.entityId }, data });
  } else {
    await d.create({ data: { id: rev.entityId, ...withDefaults(res.model, data) } });
  }
  await audit(session.userId, "content.restore", res.model, rev.entityId, revisionId);
  revalidatePath("/", "layout");
  redirect(`/admin/r/${res.key}/${rev.entityId}?restored=1`);
}

// ---------------- Enquiries ----------------

export async function updateEnquiry(id: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const status = String(fd.get("status") ?? "");
  const statuses = ["NEW", "IN_REVIEW", "QUOTED", "ACCEPTED", "IN_PROGRESS", "DELIVERED", "CLOSED"];
  if (!statuses.includes(status)) return { ok: false, message: "Choose a valid status." };
  const quote = String(fd.get("quoteAmount") ?? "").trim();
  if (quote && !/^\d+(\.\d{1,2})?$/.test(quote)) return { ok: false, message: "Enter the quotation as a number.", errors: { quoteAmount: "Enter a number." } };
  const milestones = String(fd.get("milestones") ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [title, st] = l.split("|").map((x) => x.trim());
    return { title, status: ["pending", "in-progress", "done"].includes(st) ? st : "pending" };
  });
  const clientEmail = String(fd.get("clientEmail") ?? "").trim().toLowerCase();
  let clientUserId: string | null = null;
  if (clientEmail) {
    const u = await db.user.findUnique({ where: { email: clientEmail } });
    if (!u || u.role !== "CLIENT") return { ok: false, message: "No client account uses that email. Create it under Users first.", errors: { clientEmail: "No client account with this email." } };
    clientUserId = u.id;
  }
  await db.enquiry.update({
    where: { id },
    data: {
      status: status as never,
      internalNotes: String(fd.get("internalNotes") ?? "").slice(0, 10000),
      clientMessage: String(fd.get("clientMessage") ?? "").slice(0, 10000),
      deliveryInfo: String(fd.get("deliveryInfo") ?? "").slice(0, 10000),
      quoteAmount: quote || null,
      quoteCurrency: String(fd.get("quoteCurrency") ?? "GHS").slice(0, 3),
      milestones,
      clientUserId,
    },
  });
  await audit(session.userId, "enquiry.update", "enquiry", id, status);
  return { ok: true, message: "Enquiry updated." };
}

export async function purgeOldEnquiries() {
  const session = await requireAdmin();
  const cutoff = new Date(Date.now() - 730 * 86400000);
  const { count } = await db.enquiry.deleteMany({ where: { createdAt: { lt: cutoff }, status: { in: ["NEW", "IN_REVIEW", "CLOSED"] }, clientUserId: null } });
  await audit(session.userId, "enquiry.retention_purge", "enquiry", "", `${count} deleted`);
  redirect(`/admin/enquiries?purged=${count}`);
}

export async function markSubmission(id: string) {
  const session = await requireStaff();
  await db.submission.update({ where: { id }, data: { handled: true } });
  await audit(session.userId, "submission.handled", "submission", id);
  revalidatePath("/admin/submissions");
}

// ---------------- Users ----------------

export async function createUser(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim();
  const role = String(fd.get("role") ?? "CLIENT");
  const password = String(fd.get("password") ?? "");
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!name) errors.name = "Enter a name.";
  if (!["ADMIN", "EDITOR", "CLIENT"].includes(role)) errors.role = "Choose a role.";
  const pw = passwordProblems(password);
  if (pw.length) errors.password = pw.join(" ");
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values: { email, name, role } };
  if (await db.user.findUnique({ where: { email } })) return { ok: false, message: "That email already has an account.", errors: { email: "Already in use." }, values: { email, name, role } };
  const u = await db.user.create({ data: { email, name, role: role as never, passwordHash: await hashPassword(password) } });
  await audit(session.userId, "user.create", "user", u.id, `${role} ${email}`);
  revalidatePath("/admin/users");
  return { ok: true, message: `Account created for ${email}. Share the password through a private channel; staff will set up two-step sign-in on first login.` };
}

export async function resetUserMfa(userId: string) {
  const session = await requireAdmin();
  await db.user.update({ where: { id: userId }, data: { mfaEnabled: false, totpSecret: null, mfaMethod: "email" } });
  await db.session.deleteMany({ where: { userId } });
  await audit(session.userId, "user.mfa_reset", "user", userId);
  revalidatePath("/admin/users");
}

export async function deleteUser(userId: string) {
  const session = await requireAdmin();
  if (userId === session.userId) return;
  await db.user.delete({ where: { id: userId } });
  await audit(session.userId, "user.delete", "user", userId);
  revalidatePath("/admin/users");
}

export async function changeOwnPassword(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const res = await verifyLogin(session.user.email, current);
  if (!res.ok) return { ok: false, message: "Your current password is not correct.", errors: { current: "Not correct." } };
  const pw = passwordProblems(next);
  if (pw.length) return { ok: false, message: pw.join(" "), errors: { next: pw.join(" ") } };
  await db.user.update({ where: { id: session.userId }, data: { passwordHash: await hashPassword(next) } });
  await db.session.deleteMany({ where: { userId: session.userId, id: { not: session.id } } });
  await audit(session.userId, "user.password_changed", "user", session.userId);
  return { ok: true, message: "Password changed. Other sessions were signed out." };
}

// ---------------- Settings, policies and integrations ----------------

export async function saveSettings(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireAdmin();
  const current = await getSettings();
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const lines = (k: string) => g(k).split("\n").map((l) => l.trim()).filter(Boolean);
  const next: SiteSettings = {
    ...current,
    contact: { email: g("contact.email"), phone: g("contact.phone"), whatsapp: g("contact.whatsapp").replace(/\D/g, ""), address: g("contact.address"), registration: g("contact.registration") },
    social: lines("social").map((l) => { const [label, url] = l.split("|").map((x) => x.trim()); return { label, url }; }).filter((s) => s.label && /^https:\/\//.test(s.url ?? "")),
    founder: {
      ...current.founder,
      name: g("founder.name") || DEFAULT_SETTINGS.founder.name,
      knownAs: g("founder.knownAs"),
      alias: g("founder.alias"),
      portraitUrl: g("founder.portraitUrl"),
      portraitAlt: g("founder.portraitAlt"),
      shortBio: g("founder.shortBio"),
      bio: g("founder.bio"),
      education: g("founder.education"),
      milestones: lines("founder.milestones"),
      music: g("founder.music"),
      publications: g("founder.publications"),
      cvUrl: g("founder.cvUrl"),
      cv: g("founder.cv").slice(0, 20000),
      show: { education: !!fd.get("show.education"), music: !!fd.get("show.music"), spirituality: !!fd.get("show.spirituality"), cv: !!fd.get("show.cv") },
    },
    hero: { headline: g("hero.headline") || DEFAULT_SETTINGS.hero.headline, copy: g("hero.copy") || DEFAULT_SETTINGS.hero.copy },
    currencies: Array.from(new Set(["GHS", ...g("currencies").toUpperCase().split(/[\s,]+/).filter((c) => /^[A-Z]{3}$/.test(c))])),
    newsletterEnabled: !!fd.get("newsletterEnabled"),
  };
  if (next.founder.portraitUrl && !next.founder.portraitAlt) return { ok: false, message: "Add a text alternative for the founder portrait.", errors: { "founder.portraitAlt": "Required when a portrait is set." } };
  const before = await db.setting.findUnique({ where: { key: "site" } });
  if (before) await db.revision.create({ data: { entity: "setting", entityId: "site", data: before.value as Prisma.InputJsonValue, userId: session.userId } });
  await db.setting.upsert({ where: { key: "site" }, create: { key: "site", value: next }, update: { value: next } });
  await audit(session.userId, "settings.update", "setting", "site");
  revalidatePath("/", "layout");
  after(() => submitIndexNow(["/", "/about", "/about/founder", "/contact"], "settings saved"));
  return { ok: true, message: "Settings saved." };
}

export async function saveLegal(key: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireAdmin();
  if (!(key in LEGAL_TITLES)) return { ok: false, message: "Unknown policy." };
  const body = String(fd.get("body") ?? "").slice(0, 50000);
  const k = `legal:${key as LegalKey}`;
  await db.setting.upsert({ where: { key: k }, create: { key: k, value: { body } }, update: { value: { body } } });
  await audit(session.userId, "policy.update", "setting", k);
  revalidatePath(`/${key}`);
  after(() => submitIndexNow([`/${key}`], "policy saved"));
  return { ok: true, message: "Policy saved." };
}

/** Tells IndexNow search engines about every page in the sitemap. */
export async function submitAllToSearchEngines() {
  const session = await requireAdmin();
  const urls = (await sitemap()).map((e) => e.url);
  const r = await submitIndexNow(urls, "full resubmission");
  await audit(session.userId, "seo.indexnow_all", "site", "", r.message);
  revalidatePath("/admin/seo");
  redirect(`/admin/seo?indexnow=${r.ok ? "ok" : r.skipped ? "skipped" : "failed"}`);
}

export async function runGithubSync() {
  const session = await requireStaff();
  const results = await syncGithubReleases();
  await audit(session.userId, "integration.github_sync", "release", "", results.map((r) => `${r.product}: ${r.message}`).join("; "));
  revalidatePath("/admin/integrations");
  redirect("/admin/integrations?synced=1");
}

// ---------------- First-time setup ----------------

export async function setupFirstAdmin(_: AdminState, fd: FormData): Promise<AdminState> {
  const expected = process.env.SETUP_TOKEN ?? "";
  const token = String(fd.get("token") ?? "");
  if (expected.length < 24 || token.length !== expected.length || !safeEqual(token, expected)) return { ok: false, message: "This setup link is not valid." };
  if (!(await rateLimit("setup", 10, 3600))) return { ok: false, message: "Too many attempts. Try again later." };
  if ((await db.user.count()) > 0) return { ok: false, message: "Setup has already been completed. Sign in at /admin." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!name) errors.name = "Enter your name.";
  const pw = passwordProblems(password);
  if (pw.length) errors.password = pw.join(" ");
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors, values: { email, name } };
  const u = await db.user.create({ data: { email, name, role: "ADMIN", passwordHash: await hashPassword(password) } });
  await audit(u.id, "setup.first_admin", "user", u.id);
  redirect("/admin/login");
}

// ---------------- Client projects: invoices, payments, messages, documents ----------------

function amountOk(s: string) { return /^\d+(\.\d{1,2})?$/.test(s); }

export async function createInvoice(enquiryId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const title = String(fd.get("title") ?? "").trim().slice(0, 160);
  const amount = String(fd.get("amount") ?? "").trim();
  const currency = String(fd.get("currency") ?? "GHS").slice(0, 3).toUpperCase();
  const due = String(fd.get("dueAt") ?? "");
  const errors: Record<string, string> = {};
  if (!title) errors.title = "Say what the invoice is for, for example Milestone 1: design.";
  if (!amountOk(amount)) errors.amount = "Enter the amount as a number, for example 1500.";
  if (due && Number.isNaN(Date.parse(due))) errors.dueAt = "Enter a valid date.";
  if (Object.keys(errors).length) return { ok: false, message: "Some fields need attention.", errors };
  const count = await db.invoice.count();
  const number = `INV-${new Date().getUTCFullYear()}-${String(count + 1).padStart(4, "0")}`;
  await db.invoice.create({ data: { enquiryId, number, title, amount, currency, dueAt: due ? new Date(due) : null, notes: String(fd.get("notes") ?? "").slice(0, 2000) } });
  await audit(session.userId, "invoice.create", "enquiry", enquiryId, `${number} ${currency} ${amount}`);
  revalidatePath(`/admin/enquiries/${enquiryId}`);
  return { ok: true, message: `Invoice ${number} created. The client can see it in the portal.` };
}

export async function recordPayment(enquiryId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const invoiceId = String(fd.get("invoiceId") ?? "");
  const amount = String(fd.get("amount") ?? "").trim();
  const paidAt = String(fd.get("paidAt") ?? "");
  const inv = await db.invoice.findFirst({ where: { id: invoiceId, enquiryId }, include: { payments: true } });
  const errors: Record<string, string> = {};
  if (!inv) errors.invoiceId = "Choose an invoice.";
  if (!amountOk(amount)) errors.amount = "Enter the amount as a number.";
  if (!paidAt || Number.isNaN(Date.parse(paidAt))) errors.paidAt = "Enter the date the payment was received.";
  if (Object.keys(errors).length || !inv) return { ok: false, message: "Some fields need attention.", errors };
  await db.payment.create({ data: { invoiceId, amount, paidAt: new Date(paidAt), method: String(fd.get("method") ?? "").slice(0, 60), reference: String(fd.get("reference") ?? "").slice(0, 120) } });
  const paid = inv.payments.reduce((n, p) => n + Number(p.amount), 0) + Number(amount);
  if (paid >= Number(inv.amount)) await db.invoice.update({ where: { id: inv.id }, data: { status: "paid" } });
  await audit(session.userId, "payment.record", "invoice", inv.id, `${inv.currency} ${amount}`);
  revalidatePath(`/admin/enquiries/${enquiryId}`);
  return { ok: true, message: "Payment recorded." };
}

export async function staffMessage(enquiryId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  if (!body) return { ok: false, message: "Write a message first.", errors: { body: "Write a message." } };
  const e = await db.enquiry.findUnique({ where: { id: enquiryId }, include: { clientUser: true } });
  if (!e) return { ok: false, message: "Enquiry not found." };
  await db.message.create({ data: { enquiryId, fromClient: false, authorName: session.user.name, body } });
  if (e.clientUser) await notify(`New message about your project ${e.reference}`, `${session.user.name} wrote a message. Sign in to the client portal to read it.`, e.clientUser.email);
  await audit(session.userId, "message.send", "enquiry", enquiryId);
  revalidatePath(`/admin/enquiries/${enquiryId}`);
  return { ok: true, message: e.clientUser ? "Message sent. The client was notified by email." : "Message saved. Link a client account so they can read it." };
}

export async function staffUpload(enquiryId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, message: "Choose a file.", errors: { files: "Choose a file." } };
  const stored = await storeUploads(files);
  if (!stored.ok) return { ok: false, message: stored.error, errors: { files: stored.error } };
  for (const f of stored.files) await db.clientDocument.create({ data: { enquiryId, stored: f.stored, original: f.original, size: f.size, type: f.type, fromClient: false } });
  await audit(session.userId, "document.upload", "enquiry", enquiryId);
  revalidatePath(`/admin/enquiries/${enquiryId}`);
  return { ok: true, message: `${stored.files.length} document(s) shared with the client.` };
}

export async function staffTicketReply(ticketId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  const status = String(fd.get("status") ?? "");
  const t = await db.ticket.findUnique({ where: { id: ticketId }, include: { clientUser: true } });
  if (!t) return { ok: false, message: "Request not found." };
  if (body) await db.message.create({ data: { ticketId, fromClient: false, authorName: session.user.name, body } });
  if (["open", "in-progress", "resolved"].includes(status)) await db.ticket.update({ where: { id: ticketId }, data: { status } });
  if (body) await notify(`Update on your request ${t.reference}`, "Sign in to the client portal to read the reply.", t.clientUser.email);
  await audit(session.userId, "ticket.update", "ticket", ticketId, status);
  revalidatePath(`/admin/tickets/${ticketId}`);
  return { ok: true, message: "Request updated." };
}

// ---------------- Media library ----------------

export async function uploadMedia(_: AdminState, fd: FormData): Promise<AdminState> {
  const session = await requireStaff();
  const file = fd.get("file");
  const alt = String(fd.get("alt") ?? "").trim().slice(0, 400);
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an image.", errors: { file: "Choose an image." } };
  if (!alt && fd.get("decorative") !== "on") return { ok: false, message: "Describe the image, or mark it as decorative.", errors: { alt: "Describe what the image shows." } };
  const res = await storeMedia(file);
  if (!res.ok) return { ok: false, message: res.error, errors: { file: res.error } };
  await db.media.create({ data: { stored: res.stored, original: file.name.slice(0, 120), alt, mime: res.mime, size: file.size, width: res.width, height: res.height } });
  await audit(session.userId, "media.upload", "media", res.stored);
  revalidatePath("/admin/media");
  return { ok: true, message: `Uploaded. Its address is /media/${res.stored}` };
}

export async function deleteMedia(id: string) {
  const session = await requireAdmin();
  const m = await db.media.findUnique({ where: { id } });
  if (!m) return;
  await db.media.delete({ where: { id } });
  await removeMediaFile(m.stored);
  await audit(session.userId, "media.delete", "media", m.stored);
  revalidatePath("/admin/media");
}
