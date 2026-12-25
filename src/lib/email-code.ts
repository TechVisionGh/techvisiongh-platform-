import { randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { hmac, safeEqual } from "@/lib/security";
import { notify, smtpConfig } from "@/lib/mail";

export const EMAIL_CODE_MINUTES = 10;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;

type CodeSession = { id: string; emailCodeHash: string | null; emailCodeExpires: Date | null; emailCodeSentAt: Date | null; emailCodeAttempts: number };

export async function emailConfigured() {
  return !!(await smtpConfig());
}

/** Mask an address for display: be••••@gmail.com */
export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

const digest = (sessionId: string, code: string) => hmac(`email-code:${sessionId}:${code}`);

/**
 * Sends a fresh 6-digit sign-in code to the account's email address. The code is bound to this session,
 * stored only as an HMAC, valid for 10 minutes and replaced by any newer code.
 */
export async function sendEmailCode(session: CodeSession, email: string, purpose: "signin" | "verify" | "academy" = "signin"): Promise<"sent" | "wait" | "unavailable" | "failed"> {
  if (!(await emailConfigured())) return "unavailable";
  if (session.emailCodeSentAt && Date.now() - session.emailCodeSentAt.getTime() < RESEND_SECONDS * 1000) return "wait";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.session.update({
    where: { id: session.id },
    data: { emailCodeHash: digest(session.id, code), emailCodeExpires: new Date(Date.now() + EMAIL_CODE_MINUTES * 60_000), emailCodeSentAt: new Date(), emailCodeAttempts: 0 },
  });
  const ok = purpose === "academy" ? await notify(
    `Your Tech Vision GH Academy code: ${code}`,
    [
      `Your Academy code is ${code}`,
      "Enter it to confirm your email address for Tech Vision GH Academy.",
      "",
      `It works once and expires in ${EMAIL_CODE_MINUTES} minutes.`,
      "If you did not just create an Academy account at techvisiongh.com, you can ignore this email.",
    ].join("\n"),
    email,
  ) : purpose === "verify" ? await notify(
    `Your PayLock email code: ${code}`,
    [
      `Your code to confirm your email address for PayLock is ${code}`,
      "",
      `It works once and expires in ${EMAIL_CODE_MINUTES} minutes.`,
      "If you did not just apply for PayLock at techvisiongh.com, you can ignore this email.",
    ].join("\n"),
    email,
  ) : await notify(
    `Your Tech Vision GH sign-in code: ${code}`,
    [
      `Your sign-in code is ${code}`,
      "",
      `It works once and expires in ${EMAIL_CODE_MINUTES} minutes.`,
      "If you did not just try to sign in to the Tech Vision GH dashboard, do not share this code. Change your password.",
    ].join("\n"),
    email,
  );
  return ok ? "sent" : "failed";
}

export async function checkEmailCode(session: CodeSession, input: string): Promise<"ok" | "wrong" | "expired" | "locked"> {
  const code = input.replace(/\D/g, "");
  if (!session.emailCodeHash || !session.emailCodeExpires || session.emailCodeExpires < new Date()) return "expired";
  if (session.emailCodeAttempts >= MAX_ATTEMPTS) return "locked";
  if (code.length !== 6 || !safeEqual(digest(session.id, code), session.emailCodeHash)) {
    await db.session.update({ where: { id: session.id }, data: { emailCodeAttempts: { increment: 1 } } });
    return session.emailCodeAttempts + 1 >= MAX_ATTEMPTS ? "locked" : "wrong";
  }
  await db.session.update({ where: { id: session.id }, data: { emailCodeHash: null, emailCodeExpires: null, emailCodeAttempts: 0 } });
  return "ok";
}

export const EMAIL_CODE_MESSAGES = {
  wait: "A code was sent less than a minute ago. Check your inbox and spam folder, or wait a minute before asking for another.",
  unavailable: "Email sending is not set up yet. Add the Gmail app password first.",
  failed: "The email could not be sent. Check the Gmail app password, then try again.",
  wrong: "That code is not correct. Check the latest email and try again.",
  expired: "That code has expired or was replaced. Send a new code.",
  locked: "Too many wrong codes. Send a new code.",
} as const;
