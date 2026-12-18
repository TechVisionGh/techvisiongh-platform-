import "server-only";
import { db } from "@/lib/db";
import { emit } from "./events";
import { emailReady, sendEmail, sendSms, smsReady } from "./channels";
import { scanSite } from "./scan";
import { agencyLive, siteState } from "./service";
import { watched } from "./watch";

export interface WatchReport { scanned: number; missing: string[]; restored: string[]; unreachable: number; stateChanges: number }

/**
 * Daily: visits every watched client website, notices when the PayLock code was removed or put back,
 * alerts the company and Tech Vision GH, and tells the company's system about status changes.
 */
export async function runWatch(now = new Date()): Promise<WatchReport> {
  const report: WatchReport = { scanned: 0, missing: [], restored: [], unreachable: 0, stateChanges: 0 };
  const sites = await db.paylockSite.findMany({ include: { agency: true, instalments: true } });
  for (const site of sites) {
    if (!agencyLive(site.agency, now)) continue;
    const st = siteState(site, now);

    if (st.state !== site.lastState) {
      await db.paylockSite.update({ where: { id: site.id }, data: { lastState: st.state } });
      if (site.lastState) { report.stateChanges++; void emit(site.agency, "site.state_changed", { siteKey: site.siteKey, from: site.lastState, to: st.state, overdueAmount: st.overdueAmount }); }
    }

    if (!watched({ firstSeenAt: site.firstSeenAt, balance: st.balance }) || !site.domain) continue;
    report.scanned++;
    const r = await scanSite(site.domain, site.siteKey);
    if (!r.reachable) { report.unreachable++; continue; } // a website that is down is not proof the code was removed
    await db.paylockSite.update({ where: { id: site.id }, data: { codeCheckedAt: now } });

    if (!r.found && !site.codeMissingSince) {
      const set = await db.paylockSite.updateMany({ where: { id: site.id, codeMissingSince: null }, data: { codeMissingSince: now } });
      if (set.count === 0) continue; // another run already alerted
      report.missing.push(site.name);
      const text = `PayLock alert: the PayLock code is no longer on ${site.domain} (${site.name}, client ${site.clientName}), which still owes ${st.balance.toFixed(2)} ${site.currency}. Changes through your PayLock API are paused until it is put back. If the client removed it, take the site offline at the hosting and follow your contract.`;
      if (site.agency.phone && (await smsReady())) await sendSms(site.agency.phone, text, `plwatch-${site.id}`);
      if (emailReady()) {
        await sendEmail(site.agency.email, `PayLock code removed from ${site.domain}`, text);
        if (process.env.NOTIFY_EMAIL && process.env.NOTIFY_EMAIL !== site.agency.email) await sendEmail(process.env.NOTIFY_EMAIL, `PayLock code removed: ${site.domain} (${site.agency.name})`, text);
      }
      void emit(site.agency, "site.code_missing", { siteKey: site.siteKey, domain: site.domain, balance: st.balance });
    } else if (r.found && site.codeMissingSince) {
      await db.paylockSite.update({ where: { id: site.id }, data: { codeMissingSince: null } });
      report.restored.push(site.name);
      if (emailReady()) await sendEmail(site.agency.email, `PayLock code is back on ${site.domain}`, `The PayLock code is back on ${site.domain} (${site.name}). Your PayLock API works normally again.`);
      void emit(site.agency, "site.code_restored", { siteKey: site.siteKey, domain: site.domain });
    }
  }
  return report;
}
