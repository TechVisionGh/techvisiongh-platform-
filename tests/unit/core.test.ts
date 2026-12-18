import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, totpCode, verifyTotp } from "../../src/lib/totp";
import { parseForm } from "../../src/lib/admin/form";
import { getResource } from "../../src/lib/admin/resources";
import { renderMarkdown } from "../../src/lib/content";
import { uploadPath } from "../../src/lib/uploads";

describe("TOTP (RFC 6238)", () => {
  // RFC 6238 test secret "12345678901234567890" (SHA-1), T = 59 s -> 94287082 (8 digits) -> 287082 (6 digits)
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("matches the RFC test vector", () => expect(totpCode(secret, Math.floor(59 / 30))).toBe("287082"));
  it("round-trips base32", () => expect(base32Decode(secret).toString()).toBe("12345678901234567890"));
  it("accepts one step of clock drift and rejects older codes", () => {
    const now = 1_700_000_000_000;
    const c = Math.floor(now / 30000);
    expect(verifyTotp(secret, totpCode(secret, c - 1), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, c - 3), now)).toBe(false);
    expect(verifyTotp(secret, "abc123", now)).toBe(false);
  });
});

describe("admin form parsing", () => {
  const projects = getResource("projects")!;
  const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
  const base = { name: "X", slug: "x", summary: "s", ownership: "CLIENT", category: "WEBSITE", status: "LIVE" };

  it("ignores fields that are not declared (mass assignment)", () => {
    const { data } = parseForm(projects, fd({ ...base, id: "evil", createdAt: "2000-01-01", role: "ADMIN" }));
    expect(data).not.toHaveProperty("id");
    expect(data).not.toHaveProperty("role");
  });
  it("refuses to publish a client project without approval", () => {
    expect(parseForm(projects, fd({ ...base, published: "on" })).errors.published).toBeTruthy();
    expect(parseForm(projects, fd({ ...base, published: "on", clientApproved: "on" })).errors.published).toBeUndefined();
  });
  it("rejects javascript: URLs and bad slugs", () => {
    const { errors } = parseForm(projects, fd({ ...base, slug: "Bad Slug", websiteUrl: "javascript:alert(1)" }));
    expect(errors.slug).toBeTruthy();
    expect(errors.websiteUrl).toBeTruthy();
  });
  it("refuses unverified testimonials", () => {
    const t = getResource("testimonials")!;
    expect(parseForm(t, fd({ name: "A", quote: "Q", published: "on" })).errors.published).toBeTruthy();
  });
  it("keeps release downloads on GitHub", () => {
    const r = getResource("releases")!;
    const { errors } = parseForm(r, fd({ productId: "p", version: "1.0", publishedAt: "2026-01-01T10:00", channel: "STABLE", assetUrl: "https://evil.example/file.exe" }));
    expect(errors.assetUrl).toBeTruthy();
  });
});

describe("content safety", () => {
  it("strips scripts and event handlers from Markdown", () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror="alert(1)"> [a](javascript:alert(1))');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(renderMarkdown("[a](javascript:alert(1))")).not.toMatch(/href="javascript/i);
  });
  it("blocks path traversal in stored upload names", () => {
    expect(uploadPath("../../.env")).toBeNull();
    expect(uploadPath("abc.exe")).toBeNull();
    expect(uploadPath("Ab_c-1.pdf")).not.toBeNull();
  });
});

import { renderMarkdown as rm2, readableUrlName } from "@/lib/content";
describe("readable link names", () => {
  it("names GitHub links", () => {
    expect(readableUrlName("https://github.com/a/b/pull/67")).toBe("pull request #67");
    expect(readableUrlName("https://github.com/a/b/compare/v1...v2")).toBe("changes v1 to v2");
    expect(rm2("See https://github.com/a/b/pull/67")).toContain(">pull request #67</a>");
    expect(rm2("[docs](https://example.com/x)")).toContain(">docs</a>");
  });
});
