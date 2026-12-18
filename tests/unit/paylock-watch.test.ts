import { describe, expect, it, vi, beforeEach } from "vitest";
import crypto from "node:crypto";
vi.mock("server-only", () => ({}));
const lookup = vi.fn();
vi.mock("node:dns/promises", () => ({ lookup: (...a: unknown[]) => lookup(...a) }));
const { scanSite } = await import("../../src/lib/paylock/scan");
const { signBody } = await import("../../src/lib/paylock/events");

const key = "pl_" + "c".repeat(24);
const page = (body: string, status = 200, headers: Record<string, string> = { "content-type": "text/html; charset=utf-8" }) => new Response(body, { status, headers });

describe("daily website check", () => {
  beforeEach(() => { lookup.mockReset(); lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]); });

  it("finds the code", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page(`<html><head><script src="https://techvisiongh.com/api/paylock/lock.js" data-key="${key}" defer></script></head></html>`)));
    expect(await scanSite("kofishop.com", key)).toEqual({ reachable: true, found: true });
  });
  it("notices the code is gone", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page("<html><head></head><body>Shop</body></html>")));
    expect(await scanSite("kofishop.com", key)).toEqual({ reachable: true, found: false });
  });
  it("follows redirects (www) and checks each address", async () => {
    const f = vi.fn().mockResolvedValueOnce(page("", 301, { location: "https://www.kofishop.com/" })).mockResolvedValueOnce(page(`<script src="/api/paylock/lock.js" data-key="${key}"></script>`));
    vi.stubGlobal("fetch", f);
    expect(await scanSite("kofishop.com", key)).toEqual({ reachable: true, found: true });
    expect(lookup).toHaveBeenCalledTimes(2);
  });
  it("refuses to visit private addresses, even after a redirect", async () => {
    lookup.mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }]).mockResolvedValueOnce([{ address: "169.254.169.254", family: 4 }]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page("", 302, { location: "https://metadata.internal/" })));
    expect(await scanSite("kofishop.com", key)).toEqual({ reachable: false, reason: "private address" });
  });
  it("refuses plain http redirects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page("", 301, { location: "http://kofishop.com/" })));
    expect(await scanSite("kofishop.com", key)).toMatchObject({ reachable: false });
  });
  it("does not call a site that is down 'code removed'", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page("error", 503)));
    expect(await scanSite("kofishop.com", key)).toMatchObject({ reachable: false });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await scanSite("kofishop.com", key)).toMatchObject({ reachable: false });
  });
});

describe("webhook signatures", () => {
  // The exact check published in the developer documentation, for Node.js.
  function paylockSignatureOk(rawBody: string, header: string, secret: string, now: number) {
    const m = /t=(\d+),v1=([a-f0-9]{64})/.exec(header || "");
    if (!m || Math.abs(now - Number(m[1])) > 300) return false;
    const want = crypto.createHmac("sha256", secret).update(m[1] + "." + rawBody).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2]));
  }
  const body = JSON.stringify({ type: "payment.succeeded", data: { siteKey: key } });
  it("passes the documented check", () => {
    const h = signBody("whsec_test", body, 1_800_000_000);
    expect(paylockSignatureOk(body, h, "whsec_test", 1_800_000_010)).toBe(true);
  });
  it("fails with a changed body, another secret or an old time", () => {
    const h = signBody("whsec_test", body, 1_800_000_000);
    expect(paylockSignatureOk(body + " ", h, "whsec_test", 1_800_000_010)).toBe(false);
    expect(paylockSignatureOk(body, h, "whsec_other", 1_800_000_010)).toBe(false);
    expect(paylockSignatureOk(body, h, "whsec_test", 1_800_001_000)).toBe(false);
  });
});
