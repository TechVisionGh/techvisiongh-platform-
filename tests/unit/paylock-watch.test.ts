import { describe, expect, it, vi, beforeEach } from "vitest";
import crypto from "node:crypto";
vi.mock("server-only", () => ({}));
const { scanSite } = await import("../../src/lib/paylock/scan");
const { signBody } = await import("../../src/lib/paylock/events");
const { safeRequest } = await import("../../src/lib/paylock/safefetch");

const key = "pl_" + "c".repeat(24);
type R = { status: number; headers: Record<string, string>; body: string };
const html = (body: string): R => ({ status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body });
const fake = (...answers: (R | Error)[]) => {
  const calls: string[] = [];
  const fn = async (url: string, o?: { headers?: Record<string, string> }) => {
    calls.push(url + " " + (o?.headers?.["User-Agent"] ?? ""));
    const a = answers.shift()!;
    if (a instanceof Error) throw a;
    return a;
  };
  return Object.assign(fn, { calls });
};

describe("daily website check", () => {
  it("finds the code, looking like an ordinary browser", async () => {
    const f = fake(html(`<script src="https://techvisiongh.com/api/paylock/lock.js" data-key="${key}" defer></script>`));
    expect(await scanSite("kofishop.com", key, f as never)).toEqual({ reachable: true, found: true });
    expect(f.calls[0]).toMatch(/^https:\/\/kofishop\.com\/ Mozilla\/5\.0/);
  });
  it("notices the code is gone", async () => {
    expect(await scanSite("kofishop.com", key, fake(html("<p>Shop</p>")) as never)).toEqual({ reachable: true, found: false });
  });
  it("follows https redirects", async () => {
    const f = fake({ status: 301, headers: { location: "https://www.kofishop.com/" }, body: "" }, html(`<script src="/api/paylock/lock.js" data-key="${key}"></script>`));
    expect(await scanSite("kofishop.com", key, f as never)).toEqual({ reachable: true, found: true });
    expect(f.calls[1]).toMatch(/^https:\/\/www\.kofishop\.com\//);
  });
  it("refuses redirects to plain http", async () => {
    expect(await scanSite("kofishop.com", key, fake({ status: 301, headers: { location: "http://kofishop.com/" }, body: "" }) as never)).toMatchObject({ reachable: false });
  });
  it("reports private addresses", async () => {
    expect(await scanSite("kofishop.com", key, fake(new Error("private address refused")) as never)).toEqual({ reachable: false, reason: "private address" });
  });
  it("does not call a site that is down 'code removed'", async () => {
    expect(await scanSite("kofishop.com", key, fake({ status: 503, headers: { "content-type": "text/html" }, body: "" }) as never)).toMatchObject({ reachable: false });
    expect(await scanSite("kofishop.com", key, fake(new Error("timeout")) as never)).toMatchObject({ reachable: false });
  });
});

describe("safe requests", () => {
  it("refuses to connect to this machine, even by name", async () => {
    await expect(safeRequest("https://localhost:9/")).rejects.toThrow(/private address/);
    await expect(safeRequest("https://127.0.0.1:9/")).rejects.toThrow(/private address/);
    await expect(safeRequest("https://[::1]:9/")).rejects.toThrow(/private address/);
    await expect(safeRequest("https://169.254.169.254/latest/meta-data/")).rejects.toThrow(/private address/);
  });
  it("refuses plain http and addresses with passwords", async () => {
    await expect(safeRequest("http://example.com/")).rejects.toThrow(/https only/);
    await expect(safeRequest("https://user:pw@example.com/")).rejects.toThrow(/credentials/);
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
