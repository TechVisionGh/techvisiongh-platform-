import "server-only";
import { redirect } from "next/navigation";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailReady, sendEmail } from "./channels";

/**
 * Company accounts control where their clients' money goes, so they need a second step at every sign-in:
 * a code sent to the company's email. Until it is entered, PayLock pages and actions are closed.
 */
export async function companySession() {
  const s = await requireClient();
  const agency = await db.paylockAgency.findFirst({ where: { ownerUserId: s.userId } });
  return { s, agency };
}

export async function requireCompanyPage() {
  const { s, agency } = await companySession();
  if (!agency) redirect("/portal");
  if (agency.selfSignup && !agency.emailVerifiedAt) redirect("/portal/paylock/verify");
  if (!s.mfaPassed) redirect("/portal/paylock/code");
  return { s, agency };
}

/** An email to the company when something sensitive changes, so a stranger in their account is noticed. */
export async function securityNotice(agency: { email: string; name: string }, what: string) {
  if (!emailReady()) return;
  const when = new Date().toLocaleString("en-GB", { timeZone: "Africa/Accra", dateStyle: "long", timeStyle: "short" });
  await sendEmail(agency.email, "PayLock security notice", `Hello ${agency.name},\n\n${what} on ${when} (Ghana time).\n\nIf this was you, there is nothing to do. If it was not, sign in, change your password, check your payment keys, and contact Tech Vision GH straight away.`);
}
