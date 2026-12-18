import "server-only";
import { SITE_URL } from "@/lib/site";

/**
 * Payment provider slot. Each provider turns "collect X for site Y" into a checkout link,
 * and turns its webhook into a confirmed payment reference.
 * Add a provider by implementing this interface and registering it in PROVIDERS.
 */
export interface CheckoutRequest {
  reference: string; // our unique reference, stored as PaylockPayment.providerRef
  amount: number;
  currency: string;
  siteKey: string;
  description: string;
  customer: { name: string; email: string; phone: string };
}

export interface PaymentProvider {
  id: string;
  label: string;
  /** Returns the URL the client is sent to in order to pay. */
  createCheckout(req: CheckoutRequest): Promise<string>;
  /** Checks a webhook call is genuine and returns the reference it confirms, or null. */
  parseWebhook(req: Request, rawBody: string): Promise<{ reference: string; succeeded: boolean } | null>;
}

/** Test provider: a fake checkout on our own site, only when PAYLOCK_TEST_MODE=true. */
const testProvider: PaymentProvider = {
  id: "test",
  label: "Test payment (no real money)",
  async createCheckout(req) {
    return `${SITE_URL}/pay/${encodeURIComponent(req.siteKey)}/test?ref=${encodeURIComponent(req.reference)}`;
  },
  async parseWebhook() {
    return null; // test payments are confirmed directly by the test checkout page
  },
};

/**
 * Bridge: placeholder until we have Bridge's API documentation and keys.
 * Fill in createCheckout (their "initialize payment" call) and parseWebhook (signature check).
 */
const bridgeProvider: PaymentProvider = {
  id: "bridge",
  label: "Bridge",
  async createCheckout() {
    throw new Error("Bridge is not connected yet. Add BRIDGE_API_KEY and the Bridge API details.");
  },
  async parseWebhook() {
    return null;
  },
};

const PROVIDERS: Record<string, PaymentProvider> = { test: testProvider, bridge: bridgeProvider };

export function activeProvider(): PaymentProvider {
  const id = process.env.PAYLOCK_PROVIDER || (process.env.PAYLOCK_TEST_MODE === "true" ? "test" : "bridge");
  return PROVIDERS[id] ?? bridgeProvider;
}

export function providerById(id: string) {
  return PROVIDERS[id] ?? null;
}

export const testModeOn = () => process.env.PAYLOCK_TEST_MODE === "true";
