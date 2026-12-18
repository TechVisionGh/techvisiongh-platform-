import "server-only";
import { safeRequest } from "./safefetch";
import { snippetPresent } from "./watch";

/**
 * Visits a client's website and reports whether the PayLock code is on its home page.
 * Uses safeRequest (https only, private addresses refused when connecting). Redirects are followed
 * by hand (at most 3), each re-checked. It looks like an ordinary browser, so a website cannot show
 * the code only to PayLock.
 */
export type ScanResult = { reachable: true; found: boolean } | { reachable: false; reason: string };

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function scanSite(domain: string, siteKey: string, request = safeRequest): Promise<ScanResult> {
  let url = `https://${domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}/`;
  for (let hop = 0; hop < 4; hop++) {
    let r;
    try {
      r = await request(url, { headers: { "User-Agent": BROWSER_UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-GB,en;q=0.9" }, stopWhen: (html) => snippetPresent(html, siteKey) });
    } catch (e) {
      return { reachable: false, reason: (e as Error).message === "private address refused" ? "private address" : "no answer" };
    }
    if (r.status >= 300 && r.status < 400 && r.headers.location) {
      try { url = new URL(r.headers.location, url).toString(); } catch { return { reachable: false, reason: "bad redirect" }; }
      if (!url.startsWith("https://")) return { reachable: false, reason: "not https" };
      continue;
    }
    if (r.status !== 200 || !/text\/html/i.test(r.headers["content-type"] ?? "")) return { reachable: false, reason: `status ${r.status}` };
    return { reachable: true, found: snippetPresent(r.body, siteKey) };
  }
  return { reachable: false, reason: "too many redirects" };
}
