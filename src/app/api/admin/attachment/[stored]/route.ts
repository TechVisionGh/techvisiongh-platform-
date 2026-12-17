import { readFile } from "node:fs/promises";
import { getSession, isStaff } from "@/lib/auth";
import { uploadPath } from "@/lib/uploads";

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(req: Request, { params }: { params: Promise<{ stored: string }> }) {
  const s = await getSession();
  if (!s || !isStaff(s.user.role) || !s.mfaPassed) return new Response("Not found", { status: 404 });
  const { stored } = await params;
  const path = uploadPath(stored);
  if (!path) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path);
    const name = (new URL(req.url).searchParams.get("name") ?? stored).replace(/[^\w.\- ]/g, "_").slice(0, 120);
    return new Response(buf, {
      headers: {
        "Content-Type": TYPES[stored.split(".").pop()!] ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${name}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
