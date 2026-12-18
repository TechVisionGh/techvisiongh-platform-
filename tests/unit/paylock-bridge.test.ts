import { describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
vi.mock("server-only", () => ({}));
const { bridgeSignatureState, normaliseGhNumber, callbackTransactionId } = await import("../../src/lib/paylock/bridge");

const secret = "s3cret";
const sign = (ts: string, body: string) => "v1=" + crypto.createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");

describe("bridge callbacks", () => {
  const body = '{"transaction_id":"PL-ABC123-DEADBEEF"}';
  const now = 1_800_000_000;
  it("accepts a correct, fresh signature", () => expect(bridgeSignatureState(body, String(now), sign(String(now), body), now, secret)).toBe("good"));
  it("refuses a wrong signature", () => expect(bridgeSignatureState(body, String(now), sign(String(now), body + "x"), now, secret)).toBe("bad"));
  it("refuses an old timestamp (replay)", () => expect(bridgeSignatureState(body, String(now - 600), sign(String(now - 600), body), now, secret)).toBe("bad"));
  it("notes an unsigned callback (status is still checked with Bridge)", () => expect(bridgeSignatureState(body, null, null, now, secret)).toBe("unsigned"));
  it("reads only our own transaction IDs", () => {
    expect(callbackTransactionId(body)).toBe("PL-ABC123-DEADBEEF");
    expect(callbackTransactionId('{"response_data":{"transaction_id":"PL-ABC123-DEADBEEF"}}')).toBe("PL-ABC123-DEADBEEF");
    expect(callbackTransactionId('{"transaction_id":"\' OR 1=1"}')).toBeNull();
    expect(callbackTransactionId("not json")).toBeNull();
  });
});

describe("ghana mobile numbers", () => {
  it("normalises common forms", () => {
    expect(normaliseGhNumber("024 412 3456")).toBe("0244123456");
    expect(normaliseGhNumber("+233244123456")).toBe("0244123456");
    expect(normaliseGhNumber("244123456")).toBe("0244123456");
  });
  it("rejects non-mobile input", () => {
    expect(normaliseGhNumber("12345")).toBe("");
    expect(normaliseGhNumber("0144123456")).toBe("");
  });
});

describe("sealed gateway keys and api keys", async () => {
  process.env.AUTH_SECRET = "x".repeat(40);
  const { sealKeys, openKeys, newApiKey, apiKeyHash } = await import("../../src/lib/paylock/secrets");
  // Built at runtime so no key-shaped text sits in the repository.
  const fakeKey = ["sk", "live", "x".repeat(24)].join("_");
  it("round-trips and hides the keys", () => {
    const sealed = sealKeys({ provider: "paystack", secretKey: fakeKey });
    expect(JSON.stringify(sealed)).not.toContain(fakeKey);
    expect(openKeys(sealed)).toEqual({ provider: "paystack", secretKey: fakeKey });
  });
  it("refuses tampered keys", () => {
    const sealed = sealKeys({ provider: "paystack", secretKey: fakeKey });
    expect(openKeys({ ...sealed, data: Buffer.from("tampered").toString("base64") })).toBeNull();
  });
  it("stores api keys only as a hash", () => {
    const k = newApiKey();
    expect(k.key).toMatch(/^plk_live_[A-Za-z0-9_-]{32}$/);
    expect(k.hash).toBe(apiKeyHash(k.key));
    expect(k.hash).not.toContain(k.key);
  });
});

const { paystackSignatureOk, paystackReference } = await import("../../src/lib/paylock/paystack");
describe("paystack webhooks", () => {
  const body = '{"event":"charge.success","data":{"reference":"PL-ABC123-DEADBEEF"}}';
  const sig = crypto.createHmac("sha512", "sk_test_key").update(body).digest("hex");
  it("accepts the right signature only", () => {
    expect(paystackSignatureOk(body, sig, "sk_test_key")).toBe(true);
    expect(paystackSignatureOk(body + " ", sig, "sk_test_key")).toBe(false);
    expect(paystackSignatureOk(body, null, "sk_test_key")).toBe(false);
  });
  it("reads only our references", () => {
    expect(paystackReference(body)).toBe("PL-ABC123-DEADBEEF");
    expect(paystackReference('{"data":{"reference":"other"}}')).toBeNull();
  });
});
