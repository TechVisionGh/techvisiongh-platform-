import { SITE_URL } from "@/lib/site";
import type { LockResult } from "./state";
import { privatePayUrl } from "./service";

type SiteRow = {
  siteKey: string; name: string; domain: string; clientName: string; clientEmail: string; clientPhone: string;
  currency: string; warnDays: number; graceDays: number; override: string;
  instalments: { id: string; label: string; amount: unknown; dueAt: Date; paidAt: Date | null }[];
};

/** What the API returns for a site. Never includes gateway keys. */
export function siteView(s: SiteRow, state: LockResult) {
  return {
    siteKey: s.siteKey, name: s.name, domain: s.domain,
    client: { name: s.clientName, email: s.clientEmail, phone: s.clientPhone },
    currency: s.currency, warnDays: s.warnDays, graceDays: s.graceDays, override: s.override,
    state: state.state, overdueAmount: state.overdueAmount, balance: state.balance, locksAt: state.locksAt,
    instalments: s.instalments.map((i) => ({ id: i.id, label: i.label, amount: Number(i.amount), dueAt: i.dueAt, paidAt: i.paidAt })),
    snippet: `<script src="${SITE_URL}/api/paylock/lock.js" data-key="${s.siteKey}" defer></script>`,
    payUrl: privatePayUrl(SITE_URL, s.siteKey),
  };
}
