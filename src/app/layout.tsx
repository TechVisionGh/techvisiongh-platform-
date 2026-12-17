import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { BRAND, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND.name} | Software, accessibility and digital businesses in Ghana`, template: `%s | ${BRAND.short}` },
  description: BRAND.statement,
  applicationName: BRAND.short,
  icons: { icon: "/brand/mark.svg" },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f0e8" },
    { media: "(prefers-color-scheme: dark)", color: "#070d1a" },
  ],
};

// Applies saved display preferences before first paint, so there is no flash of the wrong theme.
const PREFS_SCRIPT = `(function(){try{var d=document.documentElement,p=JSON.parse(localStorage.getItem("tvgh-prefs")||"{}");
var t=p.theme&&p.theme!=="system"?p.theme:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=t;
if(p.contrast)d.dataset.contrast=p.contrast;if(p.motion)d.dataset.motion=p.motion;if(p.text)d.dataset.text=p.text;if(p.spacing)d.dataset.spacing=p.spacing;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en-GB" data-theme="light" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
