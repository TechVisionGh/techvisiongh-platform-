import "server-only";
import { lookup } from "node:dns/promises";
import { isPrivateAddress, snippetPresent } from "./watch";

/**
 * Visits a client's website and reports whether the PayLock code is on its home page.
 * Safe against being pointed at our own network: https only, the address is resolved first and
 * private addresses are refused, redirects are followed by hand (max 3) and each one re-checked,
 * at most 1 MB is read, 15 seconds in all.
 */
export type ScanResult = { reachable: true; found: boolean } | { reachable: false; reason: string };

export async function scanSite(domain: string, siteKey: string): Promise<ScanResult> {
  let url = `https://${domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}/`;
  const deadline = AbortSignal.timeout(15_000);
  for (let hop = 0; hop < 4; hop++) {
    let u: URL;
    try { u = new URL(url); } catch { return { reachable: false, reason: "bad address" }; }
    if (u.protocol !== "https:") return { reachable: false, reason: "not https" };
    try {
      const addrs = await lookup(u.hostname, { all: true });
      if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) return { reachable: false, reason: "private address" };
    } catch {
      return { reachable: false, reason: "domain not found" };
    }
    let r: Response;
    try {
      r = await fetch(u, { redirect: "manual", signal: deadline, headers: { "User-Agent": "PayLock-Check/1.0 (+https://techvisiongh.com/paylock-guide)", Accept: "text/html" } });
    } catch {
      return { reachable: false, reason: "no answer" };
    }
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      url = new URL(r.headers.get("location")!, u).toString();
      continue;
    }
    if (r.status !== 200 || !/text\/html/i.test(r.headers.get("content-type") ?? "")) return { reachable: false, reason: `status ${r.status}` };
    const reader = r.body?.getReader();
    let html = "";
    if (reader) {
      const dec = new TextDecoder();
      for (let total = 0; total < 1_048_576; ) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        html += dec.decode(value, { stream: true });
        if (snippetPresent(html, siteKey)) { reader.cancel().catch(() => {}); return { reachable: true, found: true }; }
      }
      reader.cancel().catch(() => {});
    }
    return { reachable: true, found: snippetPresent(html, siteKey) };
  }
  return { reachable: false, reason: "too many redirects" };
}
