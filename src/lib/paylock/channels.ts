import "server-only";
import { notify, smtpAccount } from "@/lib/mail";

/**
 * How PayLock reaches people. Each channel is optional: when its keys are not set in hPanel it is skipped
 * and the others still work. A sender never throws; it returns { ok, reply }.
 *
 *  - SMS: Moolre (same provider as Netwave Store). MOOLRE_VAS_KEY, optional PAYLOCK_SMS_SENDER (max 11 letters).
 *  - WhatsApp: Meta WhatsApp Business Cloud API. WhatsApp only allows business-started messages through an
 *    approved template, so WHATSAPP_TEMPLATE names a template with five body variables:
 *    {{1}} name, {{2}} website, {{3}} amount, {{4}} when, {{5}} payment link.
 *    WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE, optional WHATSAPP_LANG (default en).
 *  - Email: the site's existing mail settings (SMTP_*).
 */
export type Sent = { ok: boolean; reply: string };

/** 0241234567 or +233241234567 becomes 233241234567. Ghana mobiles only. */
export function intlGh(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (/^0[235]\d{8}$/.test(d)) return "233" + d.slice(1);
  if (/^233[235]\d{8}$/.test(d)) return d;
  return null;
}

export const smsReady = () => !!process.env.MOOLRE_VAS_KEY;
export const emailReady = () => !!smtpAccount();
export const whatsappReady = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE);

export async function sendSms(phone: string, text: string, ref: string): Promise<Sent> {
  const to = intlGh(phone);
  if (!to) return { ok: false, reply: "Not a Ghana mobile number" };
  if (!smsReady()) return { ok: false, reply: "SMS is not set up" };
  try {
    const r = await fetch(process.env.MOOLRE_SMS_URL || "https://api.moolre.com/open/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-VASKEY": process.env.MOOLRE_VAS_KEY! },
      body: JSON.stringify({
        type: 1,
        senderid: (process.env.PAYLOCK_SMS_SENDER || "TechVision").replace(/[^A-Za-z0-9 ]/g, "").slice(0, 11),
        messages: [{ recipient: to, message: text.replace(/\s+/g, " ").trim().slice(0, 459), ref }],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const reply = (await r.text()).slice(0, 300);
    let j: { status?: unknown; message?: unknown } | null = null;
    try { j = JSON.parse(reply); } catch { /* not JSON */ }
    const ok = r.ok && !!j && (j.status === 1 || j.status === "1" || j.status === true || /success/i.test(String(j.message ?? "")));
    return { ok, reply };
  } catch (e) {
    return { ok: false, reply: (e as Error).name === "TimeoutError" ? "No answer from Moolre" : (e as Error).message };
  }
}

export async function sendWhatsApp(phone: string, vars: [string, string, string, string, string]): Promise<Sent> {
  const to = intlGh(phone);
  if (!to) return { ok: false, reply: "Not a Ghana mobile number" };
  if (!whatsappReady()) return { ok: false, reply: "WhatsApp is not set up" };
  try {
    const base = (process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v23.0").replace(/\/$/, "");
    const r = await fetch(`${base}/${encodeURIComponent(process.env.WHATSAPP_PHONE_ID!)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to, type: "template",
        template: {
          name: process.env.WHATSAPP_TEMPLATE, language: { code: process.env.WHATSAPP_LANG || "en" },
          components: [{ type: "body", parameters: vars.map((t) => ({ type: "text", text: t.slice(0, 200) })) }],
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const reply = (await r.text()).slice(0, 300);
    return { ok: r.ok && reply.includes('"messages"'), reply };
  } catch (e) {
    return { ok: false, reply: (e as Error).message };
  }
}

export async function sendEmail(to: string, subject: string, text: string): Promise<Sent> {
  if (!to) return { ok: false, reply: "No email address" };
  const ok = await notify(subject, text, to);
  return { ok, reply: ok ? "sent" : "Email is not set up or failed" };
}
