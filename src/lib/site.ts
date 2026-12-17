import { cache } from "react";
import { db } from "./db";

export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const BRAND = {
  name: "Tech Vision GH Digital Solutions",
  short: "Tech Vision GH",
  tagline: "Engineering Beyond Boundaries. Innovation Beyond Sight.",
  statement: "Building intelligent, accessible and commercially practical digital solutions for individuals, businesses and communities.",
};

export type SiteSettings = {
  contact: { email: string; phone: string; whatsapp: string; address: string; registration: string };
  social: { label: string; url: string }[];
  founder: {
    name: string;
    alias: string;
    portraitUrl: string;
    portraitAlt: string;
    shortBio: string;
    bio: string;
    show: { education: boolean; music: boolean; spirituality: boolean; cv: boolean };
    education: string;
    milestones: string[];
    music: string;
    publications: string;
    cvUrl: string;
  };
  hero: { headline: string; copy: string };
  currencies: string[];
  newsletterEnabled: boolean;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  contact: {
    email: "",
    phone: "",
    whatsapp: "233540936479",
    address: "Ofankor Post Office, Cheruben Avenue 2, Accra, Ghana",
    registration: "BN310300926",
  },
  social: [{ label: "GitHub", url: "https://github.com/TechVisionGh" }],
  founder: {
    name: "Ofori Vicar Benjamin",
    alias: "Dr. Ancient",
    portraitUrl: "",
    portraitAlt: "",
    shortBio:
      "Founder of Tech Vision GH. A blind software developer, entrepreneur, educator and keyboardist who builds screen readers, marketplaces and business systems in Ghana.",
    bio: "",
    show: { education: false, music: true, spirituality: false, cv: false },
    education: "",
    milestones: [],
    music: "",
    publications: "",
    cvUrl: "",
  },
  hero: {
    headline: "Building Technology Without Boundaries.",
    copy: "Tech Vision GH Digital Solutions develops software, digital businesses and accessible technologies that transform how people work, connect, learn and participate in the digital economy.",
  },
  currencies: ["GHS", "USD", "GBP", "EUR", "NGN"],
  newsletterEnabled: true,
};

function merge<T>(base: T, over: unknown): T {
  if (!over || typeof over !== "object" || Array.isArray(over) || base === null || typeof base !== "object" || Array.isArray(base)) {
    return (over ?? base) as T;
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) out[k] = merge((base as Record<string, unknown>)[k], v);
  return out as T;
}

export const getSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const row = await db.setting.findUnique({ where: { key: "site" } });
    return merge(DEFAULT_SETTINGS, row?.value);
  } catch {
    return DEFAULT_SETTINGS;
  }
});
