import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./security";
import { UPLOAD_DIR } from "./uploads";

// Public images (screenshots, logos, portraits) live outside the code folder, so redeploys keep them.
export const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR ?? `${UPLOAD_DIR}-media`);
const MAX = 4 * 1024 * 1024;

type Kind = { ext: "png" | "jpg" | "webp"; mime: string };

function sniff(b: Buffer): Kind | null {
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null; // SVG and everything else is refused: SVG can carry script.
}

function dimensions(b: Buffer, ext: Kind["ext"]): { width: number; height: number } | null {
  try {
    if (ext === "png") return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (ext === "webp") {
      const chunk = b.subarray(12, 16).toString("latin1");
      if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
      if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") { const bits = b.readUInt32LE(21); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
    }
    if (ext === "jpg") {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch { /* unreadable header */ }
  return null;
}

export async function storeMedia(file: File): Promise<{ ok: true; stored: string; mime: string; width: number | null; height: number | null } | { ok: false; error: string }> {
  if (file.size > MAX) return { ok: false, error: "Images can be up to 4 MB. Save screenshots as WebP or JPEG to make them smaller." };
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind) return { ok: false, error: "Use a PNG, JPEG or WebP image." };
  const dim = dimensions(buf, kind.ext);
  const stored = `${randomToken(12)}.${kind.ext}`;
  await mkdir(MEDIA_DIR, { recursive: true });
  await writeFile(path.join(MEDIA_DIR, stored), buf, { mode: 0o644 });
  return { ok: true, stored, mime: kind.mime, width: dim?.width ?? null, height: dim?.height ?? null };
}

export function mediaPath(stored: string) {
  if (!/^[A-Za-z0-9_-]+\.(png|jpg|webp)$/.test(stored)) return null;
  return path.join(MEDIA_DIR, stored);
}

export async function removeMediaFile(stored: string) {
  const p = mediaPath(stored);
  if (p) await unlink(p).catch(() => undefined);
}
