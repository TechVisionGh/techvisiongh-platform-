import { db } from "./db";
import { submitIndexNow } from "./indexnow";

type GhAsset = { name: string; size: number; browser_download_url: string; digest?: string | null; state?: string };
type GhRelease = {
  tag_name: string;
  name: string | null;
  body: string | null;
  html_url: string;
  published_at: string | null;
  prerelease: boolean;
  draft: boolean;
  assets: GhAsset[];
};

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const INSTALLER = /\.(exe|msi|nvda-addon|apk)$/i;
const DOWNLOAD_HOST = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/releases\/download\//;
const SYNC_EVERY_MS = 30 * 60 * 1000;

function osFor(name: string) {
  if (/\.nvda-addon$/i.test(name)) return "Windows with NVDA";
  if (/\.(exe|msi)$/i.test(name)) return /x64|amd64|win64/i.test(name) ? "Windows 10 and 11, 64-bit" : "Windows";
  if (/\.apk$/i.test(name)) return "Android";
  return "";
}

/** Picks the installer and checks that it really is a GitHub release download for this repository. */
function pickAsset(repo: string, assets: GhAsset[]) {
  const a = assets.find((x) => INSTALLER.test(x.name) && (x.state ?? "uploaded") === "uploaded");
  if (!a) return null;
  const url = a.browser_download_url;
  if (!DOWNLOAD_HOST.test(url) || !url.toLowerCase().startsWith(`https://github.com/${repo.toLowerCase()}/releases/download/`)) return null;
  const sha = a.digest?.startsWith("sha256:") ? a.digest.slice(7).toLowerCase() : "";
  return { url, name: a.name, size: a.size, sha: /^[0-9a-f]{64}$/.test(sha) ? sha : "" };
}

/**
 * Pulls releases of PUBLIC repositories into the Release table.
 * - Draft releases are never read.
 * - Pre-releases arrive on the beta channel and are never published automatically.
 * - When a product allows it, a normal release with an installer that carries a SHA-256 checksum is
 *   published automatically; anything else waits for an administrator.
 * - On failure nothing already published changes and the failure is recorded.
 */
export async function syncGithubReleases(onlyProductId?: string) {
  const products = await db.product.findMany({ where: { githubRepo: { not: "" }, ...(onlyProductId ? { id: onlyProductId } : {}) } });
  const results: { product: string; ok: boolean; added: number; message: string }[] = [];

  for (const product of products) {
    if (!REPO_PATTERN.test(product.githubRepo)) {
      results.push({ product: product.name, ok: false, added: 0, message: "Repository name is not in owner/name form." });
      continue;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${product.githubRepo}/releases?per_page=30`, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "techvisiongh-platform",
          ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const releases = (await res.json()) as GhRelease[];
      let added = 0;
      let published = 0;
      for (const r of releases) {
        if (r.draft || !r.published_at) continue;
        const version = r.tag_name.replace(/^v/i, "");
        const asset = pickAsset(product.githubRepo, r.assets ?? []);
        const fields = {
          assetUrl: asset?.url ?? "",
          assetName: asset?.name ?? "",
          assetSize: asset?.size ?? null,
          sha256: asset?.sha ?? "",
          osSupport: asset ? osFor(asset.name) : "",
        };
        const exists = await db.release.findUnique({ where: { productId_version: { productId: product.id, version } } });
        if (exists) {
          // Fill in file details that were not known before; never change approval or notes.
          if (asset && (!exists.assetUrl || exists.assetSize === null || !exists.sha256)) await db.release.update({ where: { id: exists.id }, data: fields });
          continue;
        }
        const auto = product.autoPublish && !r.prerelease && !!asset?.sha;
        await db.release.create({
          data: {
            productId: product.id,
            version,
            title: r.name ?? r.tag_name,
            channel: r.prerelease ? "BETA" : "STABLE",
            publishedAt: new Date(r.published_at),
            notes: (r.body ?? "").slice(0, 20000),
            pageUrl: r.html_url,
            ...fields,
            source: "github",
            approved: auto,
          },
        });
        added++;
        if (auto) published++;
      }
      await tidyWaitingReleases(product.id);
      await db.product.update({ where: { id: product.id }, data: { lastSyncAt: new Date() } });
      if (published) await submitIndexNow([`/downloads/${product.slug}`, "/downloads"], `${product.name} release published`);
      results.push({
        product: product.name,
        ok: true,
        added,
        message: added ? `${added} new release(s); ${published} published automatically, ${added - published} waiting for approval.` : "No new releases.",
      });
    } catch (err) {
      results.push({ product: product.name, ok: false, added: 0, message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  for (const r of results) {
    await db.integrationRun.create({ data: { name: `GitHub releases: ${r.product}`, ok: r.ok, message: r.message } });
  }
  return results;
}

/** True when a product's releases have not been checked recently. */
export function syncDue(lastSyncAt: Date | null) {
  return !lastSyncAt || Date.now() - lastSyncAt.getTime() > SYNC_EVERY_MS;
}

/**
 * Keeps "Waiting for approval" free of duplicates: of the test builds (pre-releases) still waiting, only the newest
 * stays; releases with no downloadable file are set aside. Nothing published is touched, and set-aside
 * releases can still be approved from the releases list.
 */
export async function tidyWaitingReleases(productId: string) {
  const waiting = await db.release.findMany({ where: { productId, approved: false, withdrawn: false }, orderBy: { publishedAt: "desc" }, select: { id: true, channel: true, assetUrl: true } });
  const newestBeta = waiting.find((r) => r.channel === "BETA" && r.assetUrl);
  const drop = waiting.filter((r) => !r.assetUrl || (r.channel === "BETA" && r.id !== newestBeta?.id)).map((r) => r.id);
  if (drop.length) await db.release.updateMany({ where: { id: { in: drop } }, data: { withdrawn: true } });
  return drop.length;
}
