/**
 * Watching client websites for the PayLock code. Pure helpers, tested in tests/unit.
 * Nobody can stop the owner of a website deleting a line of code, so PayLock notices instead:
 * check-ins from the code itself, plus a daily visit to the website.
 */

/** True when the page loads PayLock with this site's key. */
export function snippetPresent(html: string, siteKey: string) {
  const hasKey = html.includes(`data-key="${siteKey}"`) || html.includes(`data-key='${siteKey}'`) || html.includes(`data-key=${siteKey}`);
  return hasKey && /\/api\/paylock\/lock\.js/.test(html);
}

/** Addresses our server must never be made to visit (this machine, the local network, cloud metadata). */
export function isPrivateAddress(ip: string) {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v4)) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v6 = ip.toLowerCase();
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("ff");
}

/** Whether a check-in should be saved (at most every 10 minutes per site, to keep database writes low). */
export function shouldRecordCheckIn(lastSeenAt: Date | null, now: Date) {
  return !lastSeenAt || now.getTime() - lastSeenAt.getTime() > 10 * 60_000;
}

/** A site is watched once its code has been seen working and its plan is not fully paid. */
export function watched(site: { firstSeenAt: Date | null; balance: number }) {
  return !!site.firstSeenAt && site.balance > 0;
}
