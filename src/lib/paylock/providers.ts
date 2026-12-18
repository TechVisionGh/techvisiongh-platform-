import "server-only";
import { SITE_URL } from "@/lib/site";
import { bridgeCreds, bridgeStartCard, bridgeStartMomo, bridgeStatus, type MomoNetwork } from "./bridge";

/**
 * Payment provider slot. Bridge is the real one; "test" moves no money and is only on when PAYLOCK_TEST_MODE=true.
 */
export interface StartRequest {
  reference: string; // our unique transaction ID, stored as PaylockPayment.providerRef
  amount: number; // cedis, fixed from our own records
  siteKey: string;
  description: string;
  name: string;
  method: "card" | "momo";
  momo?: { number: string; network: MomoNetwork };
}

export type StartResult = { kind: "redirect"; url: string } | { kind: "prompt" } | { kind: "error"; message: string };

export interface PaymentProvider {
  id: "bridge" | "test";
  start(req: StartRequest): Promise<StartResult>;
  /** The provider's own answer about our transaction. The only thing that confirms a payment. */
  check(reference: string): Promise<{ state: "success" | "failed" | "cancelled" | "pending" | "unknown"; amount: number | null }>;
}

const bridge: PaymentProvider = {
  id: "bridge",
  async start(req) {
    const callbackUrl = `${SITE_URL}/api/paylock/webhook/bridge`;
    if (req.method === "momo" && req.momo) {
      const r = await bridgeStartMomo({ transactionId: req.reference, amount: req.amount, number: req.momo.number, network: req.momo.network, name: req.name, reference: req.description, callbackUrl });
      return r.ok ? { kind: "prompt" } : { kind: "error", message: r.message };
    }
    const landingPage = `${SITE_URL}/pay/${req.siteKey}/done?ref=${encodeURIComponent(req.reference)}`;
    const r = await bridgeStartCard({ transactionId: req.reference, amount: req.amount, reference: req.description, name: req.name, callbackUrl, landingPage });
    return r.ok ? { kind: "redirect", url: r.url } : { kind: "error", message: r.message };
  },
  check: (reference) => bridgeStatus(reference),
};

const test: PaymentProvider = {
  id: "test",
  async start(req) {
    return { kind: "redirect", url: `${SITE_URL}/pay/${encodeURIComponent(req.siteKey)}/test?ref=${encodeURIComponent(req.reference)}` };
  },
  async check() {
    return { state: "pending", amount: null }; // confirmed by the test checkout page itself
  },
};

export const testModeOn = () => process.env.PAYLOCK_TEST_MODE === "true";
export const bridgeReady = () => !!bridgeCreds();

export function activeProvider(): PaymentProvider | null {
  if (testModeOn()) return test;
  return bridgeReady() ? bridge : null;
}

export function providerById(id: string): PaymentProvider | null {
  return id === "bridge" ? bridge : id === "test" && testModeOn() ? test : null;
}
