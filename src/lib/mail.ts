import nodemailer from "nodemailer";

/** Sends a plain-text notification if SMTP is configured; otherwise logs and continues. */
export async function notify(subject: string, text: string, to = process.env.NOTIFY_EMAIL) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !to) {
    console.info(`[notify skipped: SMTP not configured] ${subject}`);
    return false;
  }
  try {
    const port = Number(SMTP_PORT ?? 465);
    const transport = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    await transport.sendMail({ from: SMTP_USER, to, subject, text });
    return true;
  } catch (err) {
    console.error("notification failed", err);
    return false;
  }
}
