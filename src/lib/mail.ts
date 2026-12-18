import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";

const PASS_KEY = "mail:smtpPass";

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set to at least 32 characters");
  return createHash("sha256").update(`smtp-password:${secret}`).digest();
}

/** Stores the mail password encrypted (AES-256-GCM) in the database. It is never shown again. */
export async function saveSmtpPassword(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const value = { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
  await db.setting.upsert({ where: { key: PASS_KEY }, update: { value }, create: { key: PASS_KEY, value } });
}

async function storedPassword(): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key: PASS_KEY } });
  const v = row?.value as { iv?: string; tag?: string; data?: string } | null;
  if (!v?.iv || !v.tag || !v.data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(v.iv, "base64"));
    d.setAuthTag(Buffer.from(v.tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(v.data, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Host, port and account come from the server settings; the password from the server settings or, if not set there, the dashboard. */
export async function smtpConfig() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER } = process.env;
  if (!SMTP_HOST || !SMTP_USER) return null;
  const pass = process.env.SMTP_PASS || (await storedPassword());
  if (!pass) return null;
  return { host: SMTP_HOST, port: Number(SMTP_PORT ?? 465), user: SMTP_USER, pass, source: process.env.SMTP_PASS ? "server" : "dashboard" } as const;
}

/** The sending account, for display. Null when the server has no mail account set. */
export function smtpAccount() {
  return process.env.SMTP_HOST && process.env.SMTP_USER ? process.env.SMTP_USER : null;
}

/** Sends a plain-text email if mail is configured; otherwise logs and continues. */
export async function notify(subject: string, text: string, to = process.env.NOTIFY_EMAIL) {
  const cfg = await smtpConfig();
  if (!cfg || !to) {
    console.info(`[notify skipped: mail not configured] ${subject}`);
    return false;
  }
  try {
    const transport = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.port === 465, auth: { user: cfg.user, pass: cfg.pass } });
    await transport.sendMail({ from: `Tech Vision GH <${cfg.user}>`, to, subject, text });
    return true;
  } catch (err) {
    console.error("mail failed", (err as Error).message);
    return false;
  }
}
