import type { PrismaClient } from "@prisma/client";

/**
 * Starting prices in Ghana cedis, set by the owner in December 2026 (range GHS 1,500 to 20,000 by size).
 * Runs once per database and only fills a price that is still empty, so later edits in the dashboard are kept.
 */
const PRICES: [slug: string, priceFrom: number, priceNote: string][] = [
  ["corporate-website-development", 2000, "for a small business website of up to five pages"],
  ["ecommerce-development", 5000, "for an online shop with Mobile Money and card payments"],
  ["digital-marketplace-development", 20000, "for a multi-vendor marketplace with seller accounts and payouts"],
  ["android-app-development", 8000, "for an Android app with its own server"],
  ["desktop-software-development", 8000, "for a Windows program with an installer and updates"],
  ["custom-software-development", 10000, "for a custom system built around how you work"],
  ["business-management-systems", 6000, "for a sales, stock or records system with staff roles"],
  ["school-management-software", 5000, "for one school, with fees, results and reports"],
  ["api-development-and-integration", 3000, "to connect your system to one other service"],
  ["payment-gateway-integration", 1500, "to add one payment provider to an existing site"],
  ["business-process-automation", 3000, "to automate one business process"],
  ["assistive-technology-development", 5000, "for a screen reader add-on or accessibility tool"],
  ["accessibility-engineering", 4000, "for a full WCAG 2.2 AA audit with a written report"],
  ["website-accessibility-remediation", 2000, "for fixing the main pages of a small website"],
  ["website-performance-optimisation", 1500, "for a small website"],
  ["technical-seo", 1500, "for a technical SEO setup of a small website"],
  ["software-maintenance", 1500, "per month"],
  ["digital-technology-training", 1500, "per course"],
  ["technology-consultation", 1500, "for a consultation with a written plan"],
];

export async function seedV4(db: PrismaClient) {
  for (const [slug, priceFrom, priceNote] of PRICES) {
    await db.service.updateMany({ where: { slug, priceFrom: null }, data: { priceFrom, priceCurrency: "GHS", priceNote } });
  }
}
