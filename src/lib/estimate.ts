/**
 * Instant estimate rules, shared by the estimate page (in the browser) and the server action
 * (which works the total out again, so a changed form can never set the price).
 *
 * Website packages, extra feature prices, the plan charges, the deposit and the grace period are
 * all set here. The packages are the Starter, Growth and Premium prices from the TechVisionGH portfolio.
 * The instalments page (src/lib/legal.ts) describes the same terms: change both together.
 * All amounts are whole Ghana cedis.
 */

export type EstimatePackage = { id: string; name: string; note: string; price: number; from: boolean };
export type EstimateExtra = { id: string; name: string; note: string; price: number; includedIn: string[] };

export const PACKAGES: EstimatePackage[] = [
  { id: "starter", name: "Starter", note: "Up to 5 pages, mobile friendly, contact form, live in 1 to 2 weeks.", price: 1500, from: false },
  { id: "growth", name: "Growth", note: "Multi-page site you can edit, WhatsApp and Mobile Money, SEO basics.", price: 3500, from: false },
  { id: "premium", name: "Premium", note: "Full build, brand kit, training and priority support. Final price confirmed after a consultation.", price: 7000, from: true },
];
export type EstimatePlan = { id: string; name: string; months: number; percent: number; minimum: number };

export const EXTRAS: EstimateExtra[] = [
  { id: "momo", name: "Mobile Money and card payments", note: "Customers pay you online", price: 500, includedIn: ["growth", "premium"] },
  { id: "shop", name: "Online shop", note: "Product catalogue, cart and order alerts", price: 1500, includedIn: [] },
  { id: "accounts", name: "Customer accounts and sign-in", note: "Customers sign up and see their history", price: 1000, includedIn: [] },
  { id: "admin", name: "Admin dashboard", note: "Manage orders, customers and content in one place", price: 1200, includedIn: [] },
  { id: "booking", name: "Booking and appointments", note: "Customers choose a date and time", price: 900, includedIn: [] },
  { id: "blog", name: "Blog or news section", note: "Post articles and updates yourself", price: 400, includedIn: [] },
  { id: "seo", name: "Google search setup", note: "Titles, sitemap and Search Console", price: 400, includedIn: ["growth", "premium"] },
  { id: "whatsapp", name: "WhatsApp chat button", note: "Visitors message you in one tap", price: 100, includedIn: ["growth", "premium"] },
  { id: "brand", name: "Logo and brand kit", note: "Logo, colours and fonts", price: 700, includedIn: ["premium"] },
  { id: "android", name: "Android app version", note: "An app for the Play Store", price: 6000, includedIn: [] },
  { id: "training", name: "Staff training session", note: "Hands-on training, including screen reader users", price: 300, includedIn: ["premium"] },
];

export const PAGE_PRICE = 250;
export const MAX_PAGES = 30;

export const PLANS: EstimatePlan[] = [
  { id: "full", name: "Pay in full", months: 0, percent: 0, minimum: 0 },
  { id: "m3", name: "3 month instalment plan", months: 3, percent: 10, minimum: 150 },
  { id: "m6", name: "6 month instalment plan", months: 6, percent: 20, minimum: 300 },
];

/** Share of the total paid before work starts, on every plan. */
export const DEPOSIT_PERCENT = 50;
/** Instalment plans are offered on estimates of this amount or more. */
export const INSTALMENT_MINIMUM = 1000;
/** Days a payment can be late before a website on an instalment plan is paused (PayLock default). */
export const GRACE_DAYS = 7;

export type EstimateInput = { packageId: string; extras: string[]; pages: number; plan: string };
export type EstimateLine = { label: string; amount: number };
export type Estimate = {
  pkg: EstimatePackage;
  lines: EstimateLine[];
  subtotal: number;
  charge: number;
  total: number;
  plan: EstimatePlan;
  instalmentsAllowed: boolean;
  schedule: EstimateLine[];
};

export function extraIncluded(extra: EstimateExtra, packageId: string) {
  return extra.includedIn.includes(packageId);
}

export function findPackage(id: string) {
  return PACKAGES.find((p) => p.id === id) ?? null;
}

export function planCharge(plan: EstimatePlan, subtotal: number) {
  if (!plan.months) return 0;
  return Math.max(plan.minimum, Math.round((subtotal * plan.percent) / 100));
}

export function computeEstimate(input: EstimateInput): Estimate {
  const pages = Math.max(0, Math.min(MAX_PAGES, Math.floor(Number(input.pages) || 0)));
  const pkg = findPackage(input.packageId) ?? PACKAGES[0];
  const chosen = EXTRAS.filter((e) => input.extras.includes(e.id) && !extraIncluded(e, pkg.id));
  const lines: EstimateLine[] = [{ label: `${pkg.name} package`, amount: pkg.price }, ...chosen.map((e) => ({ label: e.name, amount: e.price }))];
  if (pages) lines.push({ label: `${pages} extra page${pages === 1 ? "" : "s"}`, amount: pages * PAGE_PRICE });
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const instalmentsAllowed = subtotal >= INSTALMENT_MINIMUM;
  let plan = PLANS.find((p) => p.id === input.plan) ?? PLANS[0];
  if (plan.months && !instalmentsAllowed) plan = PLANS[0];
  const charge = planCharge(plan, subtotal);
  const total = subtotal + charge;
  return { pkg, lines, subtotal, charge, total, plan, instalmentsAllowed, schedule: paymentSchedule(plan, total) };
}

/** Deposit first, then equal monthly payments (or two milestone payments when paying in full). The last payment absorbs rounding. */
export function paymentSchedule(plan: EstimatePlan, total: number): EstimateLine[] {
  const deposit = Math.round((total * DEPOSIT_PERCENT) / 100);
  const rest = total - deposit;
  const count = plan.months || 2;
  const each = Math.ceil(rest / count);
  const out: EstimateLine[] = [{ label: "Deposit before work starts", amount: deposit }];
  for (let i = 1; i <= count; i++) {
    const amount = i < count ? each : rest - each * (count - 1);
    out.push({ label: plan.months ? `Month ${i}` : i === 1 ? "First milestone" : "Final milestone", amount });
  }
  return out;
}

export function cedis(n: number) {
  return `GHS ${Math.round(n).toLocaleString("en-GH")}`;
}
