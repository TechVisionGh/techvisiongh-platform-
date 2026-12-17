import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./security";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./storage/uploads");
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 3;

// Allowed types are confirmed from the file's first bytes, not its name.
const SIGNATURES: { type: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { type: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { type: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { type: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
    test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04,
  },
];

export type StoredFile = { stored: string; original: string; size: number; type: string };

export async function storeUploads(files: File[]): Promise<{ ok: true; files: StoredFile[] } | { ok: false; error: string }> {
  const real = files.filter((f) => f && f.size > 0);
  if (real.length > MAX_FILES) return { ok: false, error: `Attach at most ${MAX_FILES} files.` };
  const pending: { meta: StoredFile; buf: Buffer }[] = [];
  for (const f of real) {
    if (f.size > MAX_BYTES) return { ok: false, error: `${f.name} is larger than 5 MB.` };
    const buf = Buffer.from(await f.arrayBuffer());
    const sig = SIGNATURES.find((s) => s.test(buf));
    if (!sig) return { ok: false, error: `${f.name} is not a PDF, Word document, PNG or JPEG file.` };
    if (sig.ext === "docx" && !f.name.toLowerCase().endsWith(".docx")) {
      return { ok: false, error: `${f.name} is not a Word (.docx) document.` };
    }
    pending.push({
      meta: { stored: `${randomToken(18)}.${sig.ext}`, original: path.basename(f.name).slice(0, 120), size: f.size, type: sig.type },
      buf,
    });
  }
  if (pending.length) await mkdir(UPLOAD_DIR, { recursive: true });
  for (const p of pending) await writeFile(path.join(UPLOAD_DIR, p.meta.stored), p.buf, { mode: 0o600 });
  return { ok: true, files: pending.map((p) => p.meta) };
}

/** Resolves a stored name safely; returns null for anything that could escape the folder. */
export function uploadPath(stored: string) {
  if (!/^[A-Za-z0-9_-]+\.(pdf|png|jpg|docx)$/.test(stored)) return null;
  return path.join(UPLOAD_DIR, stored);
}
