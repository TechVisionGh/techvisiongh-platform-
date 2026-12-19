import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";
import { isProduction } from "@/lib/seo";

/**
 * IndexNow tells Bing, Yandex, Seznam, Naver and other participating search engines that pages changed.
 * The key is public by design (it is served at /indexnow-key.txt); it only proves the submitter controls the site.
 */
export function indexNowKey() {
  if (process.env.INDEXNOW_KEY && /^[A-Za-z0-9-]{8,128}$/.test(process.env.INDEXNOW_KEY)) return process.env.INDEXNOW_KEY;
  return createHash("sha256").update(`indexnow:${process.env.AUTH_SECRET ?? ""}`).digest("hex").slice(0, 32);
}

export const INDEXNOW_KEY_PATH = "/indexnow-key.txt";

/** Submits up to 10,000 site paths or absolute URLs. Only runs on the production site. Never throws. */
export async function submitIndexNow(pathsOrUrls: (string | null | undefined)[], reason = "content change") {
  if (!isProduction()) return { ok: false, skipped: true, message: "Not the production site." };
  const host = new URL(SITE_URL).host;
  const urlList = Array.from(
    new Set(
      pathsOrUrls
        .filter((p): p is string => !!p)
        .map((p) => (p.startsWith("http") ? p : `${SITE_URL}${p.startsWith("/") ? p : `/${p}`}`))
        .filter((u) => { try { return new URL(u).host === host; } catch { return false; } }),
    ),
  ).slice(0, 10000);
  if (!urlList.length) return { ok: false, skipped: true, message: "Nothing to submit." };
  let ok = false;
  let message = "";
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key: indexNowKey(), keyLocation: `${SITE_URL}${INDEXNOW_KEY_PATH}`, urlList }),
      signal: AbortSignal.timeout(10000),
    });
    ok = res.status === 200 || res.status === 202;
    message = `${urlList.length} URL(s), ${reason}: answered ${res.status}`;
  } catch (err) {
    message = `${urlList.length} URL(s), ${reason}: ${err instanceof Error ? err.message : "failed"}`;
  }
  try {
    await db.integrationRun.create({ data: { name: "IndexNow", ok, message: message.slice(0, 500) } });
  } catch { /* logging must not break publishing */ }
  return { ok, skipped: false, message };
}

/**
 * After each deploy, announce every sitemap page once, so pages and prices that arrive with new code
 * reach Bing without anyone pressing "Submit all". Runs once per build, two minutes after the server starts.
 */
export function announceDeploy(buildId: string) {
  const run = async () => {
    try {
      const key = "indexnow:deploy";
      const last = await db.setting.findUnique({ where: { key } });
      if ((last?.value as { buildId?: string } | null)?.buildId === buildId) return;
      const { default: sitemap } = await import("@/app/sitemap");
      const r = await submitIndexNow((await sitemap()).map((e) => e.url), "new deploy");
      if (r.ok || r.skipped) await db.setting.upsert({ where: { key }, create: { key, value: { buildId } }, update: { value: { buildId } } });
    } catch { /* never affect the running site */ }
  };
  setTimeout(run, 120_000).unref?.();
}
