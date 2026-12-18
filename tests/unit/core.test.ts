import { describe, expect, it } from "vitest";
import { maskEmail } from "../../src/lib/email-code";
import { parseForm } from "../../src/lib/admin/form";
import { getResource } from "../../src/lib/admin/resources";
import { renderMarkdown } from "../../src/lib/content";
import { uploadPath } from "../../src/lib/uploads";

describe("email codes", () => {
  it("masks the address", () => expect(maskEmail("benoforikeys@gmail.com")).toBe("be••••••••••@gmail.com"));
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
