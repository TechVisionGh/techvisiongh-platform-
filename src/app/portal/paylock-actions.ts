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
