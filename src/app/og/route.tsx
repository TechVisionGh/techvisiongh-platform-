import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

let font: Buffer | null | undefined;
async function loadFont() {
  if (font !== undefined) return font;
  try { font = await readFile(path.join(process.cwd(), "public/fonts/space-grotesk-latin-600-normal.woff")); } catch { font = null; }
  return font;
}

/** Social sharing image for any page: /og?title=...&kind=... */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const title = (sp.get("title") ?? "Tech Vision GH Digital Solution").slice(0, 90);
  const kind = (sp.get("kind") ?? "").slice(0, 40);
  const f = await loadFont();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72,
        background: "linear-gradient(135deg, #0a1630 0%, #13244f 60%, #1d3a8a 100%)", color: "#eef1f8", fontFamily: f ? "SG" : "sans-serif" }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, color: "#9fb3ff", textTransform: "uppercase" }}>{kind || "Tech Vision GH"}</div>
        <div style={{ display: "flex", fontSize: title.length > 40 ? 64 : 80, lineHeight: 1.05, fontWeight: 600, maxWidth: 1000 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 28 }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, background: "#46d6ee" }} />
          Tech Vision GH Digital Solution · Accra, Ghana
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: f ? [{ name: "SG", data: f, weight: 600, style: "normal" }] : undefined,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
