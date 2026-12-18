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
