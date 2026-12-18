import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { isProduction } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Staging sites (any address other than the production domain) are kept out of search results.
  const production = isProduction();
  return {
    rules: production ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/portal", "/api/"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
