"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { notify } from "@/lib/mail";
import { rateLimit, safeUrl } from "@/lib/security";
import { storeUploads } from "@/lib/uploads";
import { getSettings } from "@/lib/site";
import { cedis, computeEstimate } from "@/lib/estimate";

export type FormState = {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  reference?: string;
  values?: Record<string, string>;
};

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);
const required = (label: string, max = 200) => text(max).min(1, `Enter ${label}.`);
const email = z.string().trim().toLowerCase().email("Enter an email address in the form name@example.com.").max(200);

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

function values(fd: FormData) {
  const v: Record<string, string> = {};
  for (const [k, val] of fd.entries()) if (typeof val === "string" && !k.startsWith("$")) v[k] = val.slice(0, 5000);
  return v;
}

/** A filled honeypot field means an automated submission. */
function isBot(fd: FormData) {
  return String(fd.get("website_confirm") ?? "").length > 0;
}

function makeReference() {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `TVGH-${ymd}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function submitEnquiry(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you. Your request has been received.", reference: "—" };
  if (!(await rateLimit("enquiry", 5, 3600))) {
    return { ok: false, message: "Too many requests from this connection. Please try again in an hour, or contact us on WhatsApp.", values: v };
  }
  const settings = await getSettings();
  const schema = z.object({
    projectType: required("the type of project", 120),
    businessName: text(200),
    industry: text(120),
    functionality: required("what the software needs to do", 5000),
    audience: text(2000),
    platform: text(120),
    budgetAmount: z.string().trim().max(20).refine((s) => s === "" || /^\d+(\.\d{1,2})?$/.test(s), "Enter the budget as a number, for example 5000."),
    currency: z.string().refine((c) => settings.currencies.includes(c), "Choose a currency from the list."),
    completionDate: z.string().trim().refine((s) => s === "" || !Number.isNaN(Date.parse(s)), "Enter a valid date."),
    paymentPreference: text(120),
    accessibilityNeeds: text(2000),
    existingUrl: text(300).refine((s) => s === "" || safeUrl(s) !== "", "Enter a full web address starting with https://"),
    name: required("your name", 120),
    email,
    phone: text(40),
    consent: z.literal("yes", { message: "Confirm that we may use these details to reply to you." }),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };

  const files = fd.getAll("documents").filter((f): f is File => f instanceof File);
  const stored = await storeUploads(files);
  if (!stored.ok) return { ok: false, message: "A file could not be accepted.", errors: { documents: stored.error }, values: v };

  const d = parsed.data;
  const reference = makeReference();
  await db.enquiry.create({
    data: {
      reference,
      projectType: d.projectType,
      businessName: d.businessName,
      industry: d.industry,
      functionality: d.functionality,
      audience: d.audience,
      platform: d.platform,
      budgetAmount: d.budgetAmount ? d.budgetAmount : null,
      currency: d.currency,
      completionDate: d.completionDate ? new Date(d.completionDate) : null,
      paymentPreference: d.paymentPreference,
      accessibilityNeeds: d.accessibilityNeeds,
      existingUrl: safeUrl(d.existingUrl),
      name: d.name,
      email: d.email,
      phone: d.phone,
      attachments: stored.files,
      milestones: [],
    },
  });
  await notify(
    `New project enquiry ${reference}`,
    `${d.name} (${d.email}) asked about: ${d.projectType}\nBusiness: ${d.businessName}\nBudget: ${d.budgetAmount || "not given"} ${d.currency}\n\nOpen the dashboard to review it.`,
  );
  return { ok: true, message: "Your project request has been received.", reference };
}

export async function submitFeedback(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you. Your message has been received." };
  if (!(await rateLimit("feedback", 8, 3600))) return { ok: false, message: "Too many messages from this connection. Please try again later.", values: v };
  const schema = z.object({
    kind: z.enum(["ACCESSIBILITY_ISSUE", "TESTER_SIGNUP", "SUPPORT", "CONTACT"]),
    name: required("your name", 120),
    email,
    product: text(120),
    message: required("your message", 5000),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };
  await db.submission.create({ data: parsed.data });
  await notify(`New ${parsed.data.kind.toLowerCase().replace("_", " ")} from ${parsed.data.name}`, parsed.data.message);
  return { ok: true, message: "Thank you. Your message has been received and we will reply by email." };
}

export async function subscribe(_: FormState, fd: FormData): Promise<FormState> {
  if (isBot(fd)) return { ok: true, message: "You are subscribed." };
  if (!(await rateLimit("subscribe", 5, 3600))) return { ok: false, message: "Too many attempts. Please try again later." };
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message, errors: { email: parsed.error.issues[0].message } };
  await db.subscriber.upsert({ where: { email: parsed.data }, create: { email: parsed.data }, update: {} });
  return { ok: true, message: "You are subscribed. We write only when there is a release or a new publication." };
}

/** Four-question enquiry: name, a way to reply, project type and a short description. */
export async function submitQuickEnquiry(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you. Your request has been received.", reference: "—" };
  if (!(await rateLimit("enquiry", 5, 3600))) {
    return { ok: false, message: "Too many requests from this connection. Please try again in an hour, or contact us on WhatsApp.", values: v };
  }
  const schema = z.object({
    name: required("your name", 120),
    contact: required("a phone number or email address", 200).refine(
      (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) || /^\+?[\d\s()-]{7,20}$/.test(c),
      "Enter an email address like name@example.com or a phone number like 024 123 4567.",
    ),
    projectType: required("the type of project", 120),
    description: required("a short description", 2000),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };
  const d = parsed.data;
  const isEmail = d.contact.includes("@");
  const reference = makeReference();
  await db.enquiry.create({
    data: {
      reference, kind: "quick", projectType: d.projectType, functionality: d.description, name: d.name,
      email: isEmail ? d.contact.toLowerCase() : "", phone: isEmail ? "" : d.contact, attachments: [], milestones: [],
    },
  });
  await notify(`New quick enquiry ${reference}`, `${d.name} (${d.contact}) asked about: ${d.projectType}\n\n${d.description}`);
  return { ok: true, message: "Your request has been received.", reference };
}

/**
 * Instant estimate request. The total is worked out again here from the service's price in the
 * database and the rules in lib/estimate, never taken from the form, and stored as a quick enquiry.
 */
export async function submitEstimateEnquiry(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you. Your request has been received.", reference: "—" };
  if (!(await rateLimit("enquiry", 5, 3600))) {
    return { ok: false, message: "Too many requests from this connection. Please try again in an hour, or contact us on WhatsApp.", values: v };
  }
  const schema = z.object({
    service: required("the type of project", 120),
    name: required("your name", 120),
    contact: required("a phone number or email address", 200).refine(
      (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) || /^\+?[\d\s()-]{7,20}$/.test(c),
      "Enter an email address like name@example.com or a phone number like 024 123 4567.",
    ),
    description: text(2000),
    agree: z.literal("yes", { error: "Tick the box to confirm you have read how the estimate and payment plans work." }),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };
  const d = parsed.data;
  const service = await db.service.findFirst({ where: { slug: d.service, published: true, priceFrom: { gt: 0 } } });
  if (!service?.priceFrom) return { ok: false, message: "Some answers need attention.", errors: { service: "Choose a type of project from the list." }, values: v };

  const est = computeEstimate({
    basePrice: service.priceFrom,
    serviceSlug: service.slug,
    extras: fd.getAll("extras").map(String),
    pages: Number(v.pages ?? 0),
    plan: v.plan ?? "full",
  });
  const summary = [
    `Instant estimate: ${service.name}`,
    ...est.lines.map((l) => `- ${l.label}: ${cedis(l.amount)}`),
    ...(est.charge ? [`- ${est.plan.name} charge (${est.plan.percent}%): ${cedis(est.charge)}`] : []),
    `Estimated total: ${cedis(est.total)}`,
    `Payment: ${est.plan.name}`,
    ...est.schedule.map((s) => `- ${s.label}: ${cedis(s.amount)}`),
    ...(d.description ? ["", d.description] : []),
  ].join("\n");

  const isEmail = d.contact.includes("@");
  const reference = makeReference();
  await db.enquiry.create({
    data: {
      reference, kind: "quick", projectType: service.name, functionality: summary, name: d.name,
      email: isEmail ? d.contact.toLowerCase() : "", phone: isEmail ? "" : d.contact,
      budgetAmount: est.total, currency: "GHS", paymentPreference: est.plan.name, attachments: [], milestones: [],
    },
  });
  await notify(`New estimate request ${reference}`, `${d.name} (${d.contact})\n\n${summary}`);
  return { ok: true, message: "Your request has been received.", reference };
}

/** Free accessibility check: a website address and a way to reply. Stored as a quick enquiry so it shows in Enquiries. */
export async function submitAccessibilityCheck(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you. Your request has been received.", reference: "—" };
  if (!(await rateLimit("enquiry", 5, 3600))) {
    return { ok: false, message: "Too many requests from this connection. Please try again in an hour, or contact us on WhatsApp.", values: v };
  }
  const schema = z.object({
    name: required("your name", 120),
    contact: required("a phone number or email address", 200).refine(
      (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) || /^\+?[\d\s()-]{7,20}$/.test(c),
      "Enter an email address like name@example.com or a phone number like 024 123 4567.",
    ),
    websiteUrl: required("the website address", 300).refine((s) => safeUrl(s) !== "" && /^https?:\/\//i.test(s), "Enter a full web address starting with https://"),
    concerns: text(2000),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };
  const d = parsed.data;
  const isEmail = d.contact.includes("@");
  const reference = makeReference();
  await db.enquiry.create({
    data: {
      reference, kind: "accessibility-check", projectType: "Free accessibility check",
      functionality: d.concerns || "No specific concerns given. Check the main pages and the most important task on the site.",
      existingUrl: safeUrl(d.websiteUrl), accessibilityNeeds: "Free accessibility check request",
      name: d.name, email: isEmail ? d.contact.toLowerCase() : "", phone: isEmail ? "" : d.contact, attachments: [], milestones: [],
    },
  });
  await notify(`Free accessibility check ${reference}`, `${d.name} (${d.contact}) asked for a free accessibility check of ${d.websiteUrl}\n\n${d.concerns}`);
  return { ok: true, message: "Your request has been received.", reference };
}

/** A client shares their experience. It is saved unverified and unpublished until an administrator confirms it with them. */
export async function submitTestimonial(_: FormState, fd: FormData): Promise<FormState> {
  const v = values(fd);
  if (isBot(fd)) return { ok: true, message: "Thank you for sharing your experience." };
  if (!(await rateLimit("testimonial", 4, 3600))) return { ok: false, message: "Too many messages from this connection. Please try again later.", values: v };
  const schema = z.object({
    name: required("your name", 120),
    role: text(160),
    projectRef: text(120),
    quote: required("your experience", 1200).min(20, "Write at least one full sentence about your experience."),
    consent: z.literal("yes", { message: "Confirm that we may contact you and publish your words with your name." }),
  });
  const parsed = schema.safeParse(v);
  if (!parsed.success) return { ok: false, message: "Some answers need attention.", errors: fieldErrors(parsed.error), values: v };
  const d = parsed.data;
  await db.testimonial.create({ data: { name: d.name, role: d.role, projectRef: d.projectRef, quote: d.quote, verified: false, published: false } });
  await notify(`New testimonial from ${d.name}`, `${d.name}${d.role ? `, ${d.role}` : ""} wrote:\n\n${d.quote}\n\nConfirm it with them, then tick Verified and Published in Dashboard > Testimonials.`);
  return { ok: true, message: "Thank you for sharing your experience. We will confirm it with you before it appears on the website." };
}
