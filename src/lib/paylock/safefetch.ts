import "server-only";
import https from "node:https";
import { lookup as dnsLookup } from "node:dns";
import { isIP, type LookupFunction } from "node:net";
import { isPrivateAddress } from "./watch";

/**
 * HTTPS requests to addresses supplied by companies (their clients' websites, their webhook address).
 * The address is checked at the moment of connecting, so a domain cannot pass the check and then point
 * somewhere else (DNS rebinding). Private, local and cloud-metadata addresses are refused. No redirects
 * are followed here; callers decide. Responses are capped in size and time.
 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as { address: string; family: number }[];
    const bad = list.find((a) => isPrivateAddress(a.address));
    if (!list.length || bad) return callback(Object.assign(new Error("private address refused"), { code: "EPRIVATE" }), "", 4);
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: typeof list) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export interface SafeResponse { status: number; headers: Record<string, string>; body: string }

export function safeRequest(url: string, o: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string; timeoutMs?: number; maxBytes?: number; stopWhen?: (soFar: string) => boolean } = {}): Promise<SafeResponse> {
  return new Promise((resolve, reject) => {
    let u: URL;
    try { u = new URL(url); } catch { return reject(new Error("bad address")); }
    if (u.protocol !== "https:") return reject(new Error("https only"));
    if (u.username || u.password) return reject(new Error("no credentials in addresses"));
    // A bare IP address skips the name lookup, so it is checked here directly.
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isPrivateAddress(host)) return reject(new Error("private address refused"));
    const max = o.maxBytes ?? 1_048_576;
    const req = https.request(u, { method: o.method ?? "GET", headers: o.headers, lookup: safeLookup, timeout: o.timeoutMs ?? 15_000 }, (res) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) if (typeof v === "string") headers[k] = v;
      let body = "";
      let total = 0;
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => {
        total += Buffer.byteLength(chunk);
        body += chunk;
        if (total >= max || o.stopWhen?.(body)) { res.destroy(); resolve({ status: res.statusCode ?? 0, headers, body }); }
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers, body }));
      res.on("error", reject);
    });
    const killer = setTimeout(() => req.destroy(new Error("timeout")), o.timeoutMs ?? 15_000);
    req.on("close", () => clearTimeout(killer));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    if (o.body) req.write(o.body);
    req.end();
  });
}
