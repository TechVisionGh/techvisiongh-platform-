import { cache } from "react";
import { db } from "./db";
import { FOUNDER_CV } from "./founder-cv";

export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const BRAND = {
  name: "Tech Vision GH Digital Solution",
  short: "Tech Vision GH",
  tagline: "Engineering Beyond Boundaries. Innovation Beyond Sight.",
  statement: "Building intelligent, accessible and commercially practical digital solutions for individuals, businesses and communities.",
};

export type SiteSettings = {
  contact: { email: string; phone: string; whatsapp: string; address: string; registration: string };
  social: { label: string; url: string }[];
  founder: {
    name: string;
    knownAs: string;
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
    cv: string;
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
    knownAs: "Benjamin Ofori",
    alias: "Dr. Ancient",
    portraitUrl: "",
    portraitAlt: "",
    shortBio:
      "Founder of Tech Vision GH. A blind software developer, entrepreneur, educator and keyboardist who builds screen readers, marketplaces and business systems in Ghana.",
    bio: "",
    show: { education: true, music: true, spirituality: false, cv: true },
    education: [
      "**Bachelor of Education in Special Education**, University of Education, Winneba, 2020 to 2024. Subjects: Special Education and Social Studies, with coursework in inclusive education, curriculum development and ICT in teaching.",
      "",
      "**Senior High School Certificate (WASSCE)**, Okuapeman Senior High School, 2012 to 2015.",
      "",
      "**Basic Education Certificate (BECE)**, Akropong School for the Blind, 2000 to 2012.",
      "",
      "**Certificates (2025):** We Can Work Academy, Digital Skills and Entrepreneurship (a Mastercard Foundation programme); RISEE, Professional and Personal Development; Ethical Hacking and Cybersecurity Fundamentals (Udemy).",
    ].join("\n"),
    milestones: [
      "February 2019 to December 2024: Head of Marketing (part-time), Comebak Clean Limited, leading digital marketing for its data and technology services.",
      "October 2023 to February 2024: ICT teaching internship, Akropong School for the Blind.",
      "July 2024: Graduated from the University of Education, Winneba (B.Ed. Special Education).",
      "January 2025: Opened the TechVisionGh software account where Tech Vision GH's code is published.",
      "January to December 2025: ICT Teacher (part-time), Morning Angels International School.",
      "2025 to 2026: ICT Teacher on National Service, Akropong School for the Blind, teaching learners with visual impairments to use computers with screen readers.",
      "October 2026: Netwave Solution data platform built; Netwave Store opened to its first sellers.",
      "October to November 2026: Development began on client systems for Prime Farms, Go Drops Logistics and Natural Brains Academy.",
      "6 December 2026: Chat Media Access 1.0.0, the WhatsApp add-on for NVDA, released.",
      "December 2026: Chat Media Access listed in the official NVDA Add-on Store.",
      "11 December 2026: Kasa Screen Reader published as free, open-source software, followed by frequent beta releases.",
      "12 December 2026: Netwave Gig Connect Android app 2.2.0 released.",
    ],
    music: "",
    publications: "",
    cvUrl: "",
    cv: FOUNDER_CV,
  },
  hero: {
    headline: "Building Technology Without Boundaries.",
    copy: "Tech Vision GH Digital Solution develops software, digital businesses and accessible technologies that transform how people work, connect, learn and participate in the digital economy.",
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
