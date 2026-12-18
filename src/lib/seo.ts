import type { Metadata } from "next";
import { BRAND, SITE_URL } from "./site";

/** Only the real public domain may be indexed; staging addresses stay out of search engines. */
export function isProduction() {
  return /^https:\/\/(www\.)?techvisiongh\.com$/.test(SITE_URL) || process.env.ALLOW_INDEXING === "true";
}

type MetaInput = {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "article";
  noindex?: boolean;
};

export function pageMetadata({ title, description, path, image, type = "website", noindex }: MetaInput): Metadata {
  const url = `${SITE_URL}${path}`;
  const fallback = `/og?title=${encodeURIComponent(title.replace(/ \| Tech Vision GH$/, ""))}`;
  const src = image || fallback;
  const images = [{ url: src.startsWith("http") ? src : `${SITE_URL}${src}`, width: 1200, height: 630 }];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: BRAND.name, type, locale: "en_GH", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    robots: noindex || !isProduction() ? { index: false, follow: false } : { index: true, follow: true, "max-image-preview": "large" },
  };
}

export const organizationLd = (contact: { email: string; phone: string; address: string }, sameAs: string[]) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: BRAND.name,
  alternateName: BRAND.short,
  url: SITE_URL,
  logo: `${SITE_URL}/brand/mark.svg`,
  slogan: BRAND.tagline,
  founder: { "@id": `${SITE_URL}/about/founder#person` },
  address: { "@type": "PostalAddress", streetAddress: contact.address, addressCountry: "GH" },
  ...(contact.email ? { email: contact.email } : {}),
  ...(contact.phone ? { telephone: contact.phone } : {}),
  sameAs,
});

export const websiteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: BRAND.name,
  publisher: { "@id": `${SITE_URL}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/projects?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path}` })),
  };
}
