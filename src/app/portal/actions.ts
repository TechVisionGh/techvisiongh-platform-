"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireClient } from "@/lib/auth";
import { notify } from "@/lib/mail";
import { rateLimit } from "@/lib/security";
import { storeUploads } from "@/lib/uploads";
import { ownedEnquiry, ticketReference } from "@/lib/portal";

export type PortalState = { ok: boolean; message: string; errors?: Record<string, string> };

export async function sendProjectMessage(reference: string, _: PortalState, fd: FormData): Promise<PortalState> {
  const s = await requireClient();
  const e = await ownedEnquiry(s.userId, reference);
  if (!e) return { ok: false, message: "Project not found." };
  if (!(await rateLimit("portal-msg", 30, 3600))) return { ok: false, message: "Too many messages. Please wait a while." };
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { ok: false, message: "Write a message first.", errors: { body: "Write a message." } };
  if (body.length > 5000) return { ok: false, message: "Messages can be up to 5,000 characters.", errors: { body: "Too long." } };
  await db.message.create({ data: { enquiryId: e.id, fromClient: true, authorName: s.user.name, body } });
  await notify(`Client message on ${e.reference}`, `${s.user.name} wrote:\n\n${body}`);
  revalidatePath(`/portal/${reference}`);
  return { ok: true, message: "Message sent." };
}

export async function uploadProjectDocument(reference: string, _: PortalState, fd: FormData): Promise<PortalState> {
  const s = await requireClient();
  const e = await ownedEnquiry(s.userId, reference);
  if (!e) return { ok: false, message: "Project not found." };
  if (!(await rateLimit("portal-upload", 20, 3600))) return { ok: false, message: "Too many uploads. Please wait a while." };
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, message: "Choose a file to upload.", errors: { files: "Choose a file." } };
  const stored = await storeUploads(files);
  if (!stored.ok) return { ok: false, message: stored.error, errors: { files: stored.error } };
  for (const f of stored.files) {
    await db.clientDocument.create({ data: { enquiryId: e.id, stored: f.stored, original: f.original, size: f.size, type: f.type, fromClient: true } });
  }
  await audit(s.userId, "portal.upload", "enquiry", e.id, `${stored.files.length} file(s)`);
  revalidatePath(`/portal/${reference}`);
  return { ok: true, message: `${stored.files.length} file(s) uploaded.` };
}

export async function openTicket(_: PortalState, fd: FormData): Promise<PortalState> {
  const s = await requireClient();
  if (!(await rateLimit("portal-ticket", 10, 3600))) return { ok: false, message: "Too many requests. Please wait a while." };
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 160);
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  const kind = fd.get("kind") === "maintenance" ? "maintenance" : "support";
  const enquiryRef = String(fd.get("enquiryRef") ?? "");
  const errors: Record<string, string> = {};
  if (!subject) errors.subject = "Give your request a short title.";
  if (!body) errors.body = "Describe what you need.";
  if (Object.keys(errors).length) return { ok: false, message: "Some answers need attention.", errors };
  // A linked project must belong to this client.
  const linked = enquiryRef ? await ownedEnquiry(s.userId, enquiryRef) : null;
  const ticket = await db.ticket.create({
    data: {
      reference: ticketReference(), clientUserId: s.userId, kind, subject, enquiryRef: linked?.reference ?? "",
      messages: { create: { fromClient: true, authorName: s.user.name, body } },
    },
  });
  await notify(`New ${kind} request ${ticket.reference}`, `${s.user.name}: ${subject}\n\n${body}`);
  redirect(`/portal/support/${ticket.reference}`);
}

export async function replyTicket(reference: string, _: PortalState, fd: FormData): Promise<PortalState> {
  const s = await requireClient();
  const t = await db.ticket.findFirst({ where: { reference, clientUserId: s.userId } });
  if (!t) return { ok: false, message: "Request not found." };
  if (!(await rateLimit("portal-msg", 30, 3600))) return { ok: false, message: "Too many messages. Please wait a while." };
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  if (!body) return { ok: false, message: "Write a message first.", errors: { body: "Write a message." } };
  await db.message.create({ data: { ticketId: t.id, fromClient: true, authorName: s.user.name, body } });
  if (t.status === "resolved") await db.ticket.update({ where: { id: t.id }, data: { status: "open" } });
  await notify(`Client reply on ${t.reference}`, body);
  revalidatePath(`/portal/support/${reference}`);
  return { ok: true, message: "Reply sent." };
}
