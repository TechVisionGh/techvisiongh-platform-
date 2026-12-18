import { readFile } from "node:fs/promises";
import { mediaPath } from "@/lib/media";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Public images uploaded in the dashboard. Names are random and never reused, so they can be cached for a year. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const p = mediaPath(file);
  if (!p) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(p);
    return new Response(buf, {
      headers: {
        "Content-Type": TYPES[file.split(".").pop()!],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
