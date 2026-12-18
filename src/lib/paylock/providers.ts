import "server-only";
import { SITE_URL } from "@/lib/site";
import { bridgeCreds, bridgeStartCard, bridgeStartMomo, bridgeStatus, type BridgeCreds, type MomoNetwork } from "./bridge";
import { paystackStart, paystackStatus } from "./paystack";
import { openKeys } from "./secrets";

/**
 * Which account a payment goes to:
 *  - MANAGED company (Tech Vision GH): Tech Vision's own Bridge account (BRIDGE_* in hPanel).
 *  - OWN_GATEWAY company: that company's Bridge or Paystack keys, sealed in the database.
 * "test" moves no money and exists only when PAYLOCK_TEST_MODE=true.
 */
export interface StartRequest {
  reference: string;
  amount: number; // cedis, from our own records
  siteKey: string;
  description: string;
  name: string;
  email: string;
  method: "card" | "momo";
  momo?: { number: string; network: MomoNetwork };
}
export type StartResult = { kind: "redirect"; url: string } | { kind: "prompt" } | { kind: "error"; message: string };
export type CheckResult = { state: "success" | "failed" | "cancelled" | "pending" | "unknown"; amount: number | null };

export interface PaymentProvider {
  id: "bridge" | "paystack" | "test";
  /** true when the provider's own page offers both MoMo and card, so we show one button. */
  hostedChoice: boolean;
  start(req: StartRequest): Promise<StartResult>;
  check(reference: string): Promise<CheckResult>;
}

type AgencyLike = { plan: "MANAGED" | "OWN_GATEWAY"; gateway: string; gatewaySecrets: unknown };

/** Test payments (no real money). Impossible in a production build, whatever the settings say. */
export const testModeOn = () => process.env.PAYLOCK_TEST_MODE === "true" && process.env.NODE_ENV !== "production";

function bridgeProvider(c: BridgeCreds): PaymentProvider {
  return {
    id: "bridge",
    hostedChoice: false,
    async start(req) {
      const callbackUrl = `${SITE_URL}/api/paylock/webhook/bridge`;
      if (req.method === "momo" && req.momo) {
        const r = await bridgeStartMomo(c, { transactionId: req.reference, amount: req.amount, number: req.momo.number, network: req.momo.network, name: req.name, reference: req.description, callbackUrl });
        return r.ok ? { kind: "prompt" } : { kind: "error", message: r.message };
      }
      const landingPage = `${SITE_URL}/pay/${req.siteKey}/done?ref=${encodeURIComponent(req.reference)}`;
      const r = await bridgeStartCard(c, { transactionId: req.reference, amount: req.amount, reference: req.description, name: req.name, callbackUrl, landingPage });
      return r.ok ? { kind: "redirect", url: r.url } : { kind: "error", message: r.message };
    },
    check: (ref) => bridgeStatus(c, ref),
  };
}

function paystackProvider(secretKey: string): PaymentProvider {
  return {
    id: "paystack",
    hostedChoice: true,
    async start(req) {
      const r = await paystackStart(secretKey, {
        reference: req.reference, amount: req.amount, email: req.email, description: req.description,
        callbackUrl: `${SITE_URL}/pay/${req.siteKey}/done?ref=${encodeURIComponent(req.reference)}`,
      });
      return r.ok ? { kind: "redirect", url: r.url } : { kind: "error", message: r.message };
    },
    check: (ref) => paystackStatus(secretKey, ref),
  };
}

const testProvider: PaymentProvider = {
  id: "test",
  hostedChoice: false,
  async start(req) {
    return { kind: "redirect", url: `${SITE_URL}/pay/${encodeURIComponent(req.siteKey)}/test?ref=${encodeURIComponent(req.reference)}` };
  },
  async check() {
    return { state: "pending", amount: null };
  },
};

/** The gateway keys of a company, decrypted only in memory. */
export function agencyGateway(a: AgencyLike): { provider: "bridge"; creds: BridgeCreds } | { provider: "paystack"; secretKey: string } | null {
  if (a.plan === "MANAGED") {
    const c = bridgeCreds();
    return c ? { provider: "bridge", creds: c } : null;
  }
  const k = openKeys(a.gatewaySecrets);
  if (k?.provider === "bridge" && a.gateway === "bridge") return { provider: "bridge", creds: { serviceId: k.serviceId, clientKey: k.clientKey, secret: k.secret } };
  if (k?.provider === "paystack" && a.gateway === "paystack") return { provider: "paystack", secretKey: k.secretKey };
  return null;
}

/** The provider for a new payment by this company's client. */
export function providerFor(a: AgencyLike): PaymentProvider | null {
  if (testModeOn()) return testProvider;
  const g = agencyGateway(a);
  if (!g) return null;
  return g.provider === "bridge" ? bridgeProvider(g.creds) : paystackProvider(g.secretKey);
}

/** The provider an existing payment was made with, bound to the same company's keys. */
export function providerForPayment(providerId: string, a: AgencyLike): PaymentProvider | null {
  if (providerId === "test") return testModeOn() ? testProvider : null;
  const g = agencyGateway(a);
  if (!g || g.provider !== providerId) return null;
  return g.provider === "bridge" ? bridgeProvider(g.creds) : paystackProvider(g.secretKey);
}
