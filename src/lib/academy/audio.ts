import "server-only";
import { mkdir, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "@/lib/security";
import { UPLOAD_DIR } from "@/lib/uploads";

/** Lesson audio lives outside the code folder and outside the public media folder: it is served only to students with access. */
export const ACADEMY_DIR = path.resolve(process.env.ACADEMY_DIR ?? `${UPLOAD_DIR}-academy`);
export const AUDIO_MAX_MB = 60;

function sniff(b: Buffer): { ext: "mp3" | "m4a" | "ogg"; mime: string } | null {
  if (b.subarray(0, 3).toString("latin1") === "ID3") return { ext: "mp3", mime: "audio/mpeg" };
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return { ext: "mp3", mime: "audio/mpeg" }; // MPEG frame sync
  if (b.subarray(4, 8).toString("latin1") === "ftyp") return { ext: "m4a", mime: "audio/mp4" };
  if (b.subarray(0, 4).toString("latin1") === "OggS") return { ext: "ogg", mime: "audio/ogg" };
  return null;
}

export async function storeAudio(file: File): Promise<{ ok: true; stored: string; mime: string; bytes: number } | { ok: false; error: string }> {
  if (!file.size) return { ok: false, error: "Choose an audio file." };
  if (file.size > AUDIO_MAX_MB * 1024 * 1024) return { ok: false, error: `Audio files can be up to ${AUDIO_MAX_MB} MB. Export at 64 kbps mono to make them smaller.` };
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind) return { ok: false, error: "Use an MP3, M4A or OGG audio file." };
  const stored = `${randomToken(16)}.${kind.ext}`;
  await mkdir(ACADEMY_DIR, { recursive: true });
  await writeFile(path.join(ACADEMY_DIR, stored), buf, { mode: 0o600 });
  return { ok: true, stored, mime: kind.mime, bytes: buf.length };
}

export function audioPath(stored: string) {
  if (!/^[A-Za-z0-9_-]+\.(mp3|m4a|ogg)$/.test(stored)) return null;
  return path.join(ACADEMY_DIR, stored);
}

export async function audioSize(stored: string) {
  const p = audioPath(stored);
  if (!p) return null;
  try { return (await stat(p)).size; } catch { return null; }
}

export async function removeAudio(stored: string) {
  const p = audioPath(stored);
  if (p) await unlink(p).catch(() => undefined);
}
