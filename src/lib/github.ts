import { db } from "./db";

type GhAsset = { name: string; size: number; browser_download_url: string; digest?: string | null };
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

/**
 * Pulls releases of PUBLIC repositories into the Release table.
 * New releases arrive unapproved: an administrator publishes them.
 * On failure nothing already published is changed and the failure is recorded.
 */
export async function syncGithubReleases() {
  const products = await db.product.findMany({ where: { githubRepo: { not: "" } } });
  const results: { product: string; ok: boolean; added: number; message: string }[] = [];

  for (const product of products) {
    if (!REPO_PATTERN.test(product.githubRepo)) {
      results.push({ product: product.name, ok: false, added: 0, message: "Repository name is not in owner/name form." });
      continue;
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${product.githubRepo}/releases?per_page=20`, {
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
      for (const r of releases) {
        if (r.draft || !r.published_at) continue;
        const version = r.tag_name.replace(/^v/i, "");
        const asset =
          r.assets.find((a) => /\.(exe|msi|nvda-addon|apk|zip)$/i.test(a.name)) ?? r.assets[0];
        const exists = await db.release.findUnique({ where: { productId_version: { productId: product.id, version } } });
        if (exists) continue;
        await db.release.create({
          data: {
            productId: product.id,
            version,
            title: r.name ?? r.tag_name,
            channel: r.prerelease ? "BETA" : "STABLE",
            publishedAt: new Date(r.published_at),
            notes: (r.body ?? "").slice(0, 20000),
            pageUrl: r.html_url,
            assetUrl: asset?.browser_download_url ?? "",
            assetName: asset?.name ?? "",
            assetSize: asset?.size ?? null,
            sha256: asset?.digest?.startsWith("sha256:") ? asset.digest.slice(7) : "",
            source: "github",
            approved: false,
          },
        });
        added++;
      }
      results.push({ product: product.name, ok: true, added, message: `${added} new release(s) waiting for approval.` });
    } catch (err) {
      results.push({ product: product.name, ok: false, added: 0, message: err instanceof Error ? err.message : "Unknown error" });
    }
  }

  for (const r of results) {
    await db.integrationRun.create({ data: { name: `GitHub releases: ${r.product}`, ok: r.ok, message: r.message } });
  }
  return results;
}
