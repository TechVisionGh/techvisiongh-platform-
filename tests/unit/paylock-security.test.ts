import { describe, expect, it, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
process.env.AUTH_SECRET = "s".repeat(40);
const { payToken, privatePayUrl } = await import("../../src/lib/paylock/service");
const { testModeOn } = await import("../../src/lib/paylock/providers");
const { cronToken, cronCommand } = await import("../../src/lib/paylock/cron");
const { originAllowed } = await import("../../src/lib/paylock/state");

const env = process.env as Record<string, string | undefined>;
afterEach(() => { env.NODE_ENV = "test"; delete env.PAYLOCK_TEST_MODE; delete env.PAYLOCK_CRON_SECRET; });

describe("private payment links", () => {
  const a = "pl_" + "1".repeat(24), b = "pl_" + "2".repeat(24);
  it("differ per website and cannot be guessed from the public key", () => {
    expect(payToken(a)).not.toBe(payToken(b));
    expect(payToken(a)).toHaveLength(24);
    expect(payToken(a)).not.toContain(a.slice(3, 10));
    expect(privatePayUrl("https://x.com", a)).toBe(`https://x.com/pay/${a}?t=${payToken(a)}`);
  });
  it("change if the server secret changes", () => {
    const before = payToken(a);
    env.AUTH_SECRET = "z".repeat(40);
    expect(payToken(a)).not.toBe(before);
    env.AUTH_SECRET = "s".repeat(40);
  });
});

describe("test payments", () => {
  it("can never be switched on in production", () => {
    env.PAYLOCK_TEST_MODE = "true";
    env.NODE_ENV = "development";
    expect(testModeOn()).toBe(true);
    env.NODE_ENV = "production";
    expect(testModeOn()).toBe(false);
  });
});

describe("daily job password", () => {
  it("is worked out from the server secret when none is set", () => {
    expect(cronToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cronCommand()).toContain(`Bearer ${cronToken()}`);
  });
  it("uses PAYLOCK_CRON_SECRET only when it is long enough", () => {
    env.PAYLOCK_CRON_SECRET = "short";
    expect(cronToken()).not.toBe("short");
    env.PAYLOCK_CRON_SECRET = "c".repeat(40);
    expect(cronToken()).toBe("c".repeat(40));
  });
});

describe("check-ins from other places", () => {
  it("never accepts localhost in production", () => {
    env.NODE_ENV = "production";
    expect(originAllowed("http://localhost:3000", "kofishop.com")).toBe(false);
    expect(originAllowed("https://kofishop.com.evil.com", "kofishop.com")).toBe(false);
    expect(originAllowed("https://evilkofishop.com", "kofishop.com")).toBe(false);
  });
});
