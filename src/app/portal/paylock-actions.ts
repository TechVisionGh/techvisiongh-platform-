"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/security";
import { createSite, fieldErrors, GatewayInput, issueApiKey, recordManualPayment, saveGatewayKeys, updateSiteSettings } from "@/lib/paylock/ops";
import { readGatewayForm, readSettingsForm, readSiteForm } from "@/lib/paylock/forms";
import { agencyLive } from "@/lib/paylock/service";
import { redirect } from "next/navigation";
import { checkEmailCode, sendEmailCode } from "@/lib/email-code";
import { getSession } from "@/lib/auth";
import { MOMO_NETWORKS, normaliseGhNumber, type MomoNetwork } from "@/lib/paylock/bridge";
import { startFeePayment } from "@/lib/paylock/fees";
import { FEE_MONTH_CHOICES } from "@/lib/paylock/signup";
import { newWebhookSecret, sealSecret } from "@/lib/paylock/secrets";
import { emit } from "@/lib/paylock/events";
import type { AdminState } from "@/app/admin/actions";

/**
 * Company dashboard actions. The company always comes from the signed-in account
 * (never from the form), and a lapsed subscription pauses every change.
 */
async function myCompany() {
  const s = await requireClient();
  const agency = await db.paylockAgency.findFirst({ where: { ownerUserId: s.userId } });
  return { s, agency };
}
const paused: AdminState = { ok: false, message: "Your PayLock subscription has lapsed, so changes are paused. Your clients' websites stay online. Contact Tech Vision GH to renew." };
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Sensitive changes ask for the account password again. */
async function passwordOk(userId: string, fd: FormData) {
  if (!(await rateLimit(`paylock-pw:${userId}`, 10, 900))) return false;
  const u = await db.user.findUnique({ where: { id: userId } });
  return !!u && (await bcrypt.compare(str(fd, "password"), u.passwordHash));
}

export async function companyAddSite(_: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  const r = readSiteForm(fd);
  if (!r.ok) return { ok: false, message: "Please correct the highlighted fields.", errors: r.errors, values: r.values };
  const site = await createSite(agency.id, r.site, r.instalments);
  await audit(s.userId, "paylock.site_add", "paylockSite", site.id, `${agency.slug}: ${site.name}`);
  revalidatePath("/portal/paylock");
  return { ok: true, message: `${site.name} was added with ${site.instalments.length} instalments. Open it to copy the code for the website.` };
}

export async function companySiteSettings(siteKey: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  const p = readSettingsForm(fd);
  if (!p.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(p.error) };
  if (!(await updateSiteSettings(agency.id, siteKey, p.data))) return { ok: false, message: "That website was not found in your account." };
  await audit(s.userId, "paylock.site_settings", "paylockSite", siteKey, p.data.override);
  revalidatePath("/portal/paylock");
  return { ok: true, message: "Saved. The website follows the new settings on its next page load." };
}

export async function companyManualPayment(siteKey: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  const amount = Number(str(fd, "amount").replace(/[^0-9.]/g, ""));
  if (!(amount > 0)) return { ok: false, message: "Enter the amount received.", errors: { amount: "Enter an amount above zero" } };
  const ref = await recordManualPayment(agency.id, siteKey, amount);
  if (!ref) return { ok: false, message: "That website was not found in your account." };
  await audit(s.userId, "paylock.manual_payment", "paylockSite", siteKey, `${amount} ${ref}`);
  revalidatePath("/portal/paylock");
  return { ok: true, message: `Recorded (reference ${ref}).` };
}

export async function companySaveGateway(_: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  if (agency.plan !== "OWN_GATEWAY") return { ok: false, message: "Your plan uses Tech Vision GH's payment account." };
  const keep = { provider: str(fd, "provider") === "paystack" ? "paystack" : "bridge", serviceId: str(fd, "serviceId") };
  if (!(await passwordOk(s.userId, fd))) return { ok: false, message: "Your password was not right. Please enter your keys and password again.", errors: { password: "Enter your account password" }, values: keep };
  const p = GatewayInput.safeParse(readGatewayForm(fd));
  if (!p.success) return { ok: false, message: "Please correct the highlighted fields.", errors: fieldErrors(p.error), values: keep };
  await saveGatewayKeys(agency.id, p.data);
  await audit(s.userId, "paylock.gateway_saved", "paylockAgency", agency.id, p.data.provider);
  revalidatePath("/portal/paylock");
  return { ok: true, message: `Your ${p.data.provider === "bridge" ? "Bridge" : "Paystack"} keys were saved securely. Your clients now pay straight into your account.` };
}

export async function companyNewApiKey(_: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  if (fd.get("confirm") !== "on") return { ok: false, message: "Tick the box to confirm the old key will stop working.", errors: { confirm: "Please confirm" } };
  if (!(await passwordOk(s.userId, fd))) return { ok: false, message: "Your password was not right.", errors: { password: "Enter your account password" } };
  const key = await issueApiKey(agency.id);
  await audit(s.userId, "paylock.api_key_issued", "paylockAgency", agency.id);
  return { ok: true, message: `Your new API key, shown only this once. Copy it now and keep it on your server, never in a website: ${key}` };
}

export async function companyVerifyEmail(_: AdminState, fd: FormData): Promise<AdminState> {
  const { agency } = await myCompany();
  const session = await getSession();
  if (!agency || !session) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (agency.emailVerifiedAt) redirect("/portal/paylock");
  const r = await checkEmailCode(session, str(fd, "code"));
  if (r !== "ok") return { ok: false, message: r === "wrong" ? "That code is not right. Check the email and try again." : r === "expired" ? "That code has expired. Send a new one." : "Too many tries. Send a new code.", errors: { code: "Enter the 6-digit code" } };
  await db.paylockAgency.update({ where: { id: agency.id }, data: { emailVerifiedAt: new Date() } });
  await audit(session.userId, "paylock.email_verified", "paylockAgency", agency.id);
  redirect("/portal/paylock?verified=1");
}

export async function companyResendCode(_: AdminState): Promise<AdminState> {
  const { agency } = await myCompany();
  const session = await getSession();
  if (!agency || !session) return { ok: false, message: "Your account is not linked to a PayLock company." };
  const r = await sendEmailCode(session, agency.email, "verify");
  return r === "sent" ? { ok: true, message: "A new code was sent. It works for 10 minutes." } : { ok: false, message: r === "wait" ? "Please wait a minute before asking for another code." : "The email could not be sent. Please try again in a few minutes." };
}

/** The company pays its PayLock fee to Tech Vision GH. The amount comes from its account, never the form. */
export async function companyPayFee(_: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agency.emailVerifiedAt && agency.selfSignup) return { ok: false, message: "Please confirm your email first." };
  if (agency.plan !== "OWN_GATEWAY") return { ok: false, message: "Your plan has no monthly fee." };
  if (!(await rateLimit(`paylock-fee:${agency.id}`, 10, 3600))) return { ok: false, message: "Too many attempts. Try again later." };
  const months = Number(str(fd, "months")) as (typeof FEE_MONTH_CHOICES)[number];
  if (!FEE_MONTH_CHOICES.includes(months)) return { ok: false, message: "Choose how many months to pay for.", errors: { months: "Choose 1, 3, 6 or 12 months" } };
  const method = str(fd, "method") === "card" ? "card" : "momo";
  let momo: { number: string; network: MomoNetwork } | undefined;
  if (method === "momo") {
    const number = normaliseGhNumber(str(fd, "number"));
    const network = str(fd, "network") as MomoNetwork;
    if (!number || !(network in MOMO_NETWORKS)) return { ok: false, message: "Enter a Ghana Mobile Money number and choose the network.", errors: { number: "Such as 024 123 4567" }, values: { method, months: String(months), network } };
    momo = { number, network };
  }
  const r = await startFeePayment(agency, months, method, momo);
  await audit(s.userId, "paylock.fee_payment_started", "paylockAgency", agency.id, `${months} month(s) ${method}`);
  if (r.kind === "error") return { ok: false, message: r.message, values: { method, months: String(months) } };
  if (r.kind === "redirect") redirect(r.url);
  redirect(`/portal/paylock/fee?ref=${r.ref}&momo=1`);
}

/** Where PayLock sends notifications about this company's clients, and the secret that signs them. */
export async function companyWebhook(_: AdminState, fd: FormData): Promise<AdminState> {
  const { s, agency } = await myCompany();
  if (!agency) return { ok: false, message: "Your account is not linked to a PayLock company." };
  if (!agencyLive(agency)) return paused;
  const url = str(fd, "webhookUrl");
  if (url && !/^https:\/\/[^\s]{4,490}$/i.test(url)) return { ok: false, message: "Use an https address.", errors: { webhookUrl: "Must start with https://" }, values: { webhookUrl: url } };
  const wantSecret = fd.get("newSecret") === "on" || (!!url && !agency.webhookSecret);
  if (wantSecret && !(await passwordOk(s.userId, fd))) return { ok: false, message: "Your password was not right.", errors: { password: "Enter your account password" }, values: { webhookUrl: url } };
  const secret = wantSecret ? newWebhookSecret() : null;
  const updated = await db.paylockAgency.update({ where: { id: agency.id }, data: { webhookUrl: url, ...(secret ? { webhookSecret: sealSecret(secret) } : {}) } });
  await audit(s.userId, "paylock.webhook_saved", "paylockAgency", agency.id, url ? new URL(url).host : "removed");
  let note = "";
  if (url && fd.get("sendTest") === "on") note = (await emit(updated, "test", { message: "PayLock test notification" })) ? " A test notification was delivered." : " The test notification could not be delivered; check the address answers with status 200.";
  return { ok: true, message: (url ? "Saved." : "Notifications are switched off.") + (secret ? ` Your webhook secret, shown only this once: ${secret}` : "") + note, values: { webhookUrl: url } };
}
