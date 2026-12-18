import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { getSession, isStaff } from "@/lib/auth";
import { uploadPath } from "@/lib/uploads";

/** A project document, for the client who owns the project or for signed-in staff. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s) return new Response("Not found", { status: 404 });
  const { id } = await params;
  const doc = await db.clientDocument.findUnique({ where: { id }, include: { enquiry: { select: { clientUserId: true } } } });
  const allowed = !!doc && ((isStaff(s.user.role) && s.mfaPassed) || (s.user.role === "CLIENT" && doc.enquiry.clientUserId === s.userId));
  if (!doc || !allowed) return new Response("Not found", { status: 404 });
  const path = uploadPath(doc.stored);
  if (!path) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path);
    return new Response(buf, {
      headers: {
        "Content-Type": doc.type,
        "Content-Disposition": `attachment; filename="${doc.original.replace(/[^\w.\- ]/g, "_")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
