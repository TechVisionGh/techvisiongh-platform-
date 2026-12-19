import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import type { ProjectCategory, ProjectStatus, Ownership, ResearchStage } from "@prisma/client";

/** Markdown written by administrators, rendered to sanitised HTML. */
export function renderMarkdown(md: string) {
  const html = marked.parse(md ?? "", { async: false, gfm: true }) as string;
  return sanitizeHtml(readableUrlLinks(html), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "figure", "figcaption", "kbd"]),
    allowedAttributes: { a: ["href", "title", "lang"], img: ["src", "alt", "width", "height", "loading"], "*": ["lang", "id"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      a: (tagName, attribs) => {
        const external = /^https?:\/\//.test(attribs.href ?? "");
        return { tagName, attribs: external ? { ...attribs, rel: "noopener noreferrer" } : attribs };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
    },
  });
}

/** Name a link whose visible text is just its own URL, so screen readers don't read the address character by character. */
export function readableUrlName(url: string): string {
  const gh = url.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/(pull|issues|compare|releases\/tag|commit)\/([^/?#]+)/);
  if (gh) {
    const [, kind, ref] = gh;
    if (kind === "pull") return `pull request #${ref}`;
    if (kind === "issues") return `issue #${ref}`;
    if (kind === "compare") return `changes ${ref.replace("...", " to ")}`;
    if (kind === "releases/tag") return `release ${ref}`;
    return `commit ${ref.slice(0, 7)}`;
  }
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? " page" : "");
  } catch {
    return url;
  }
}

function readableUrlLinks(html: string) {
  return html.replace(/<a href="([^"]+)">(https?:\/\/[^<]+)<\/a>/g, (all, href: string, text: string) =>
    href === text ? `<a href="${href}">${readableUrlName(href)}</a>` : all,
  );
}

export function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export type Capability = { label: string; state: "live" | "in-development" | "planned" };
export function capabilities(value: unknown): Capability[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is Capability => !!v && typeof v === "object" && typeof (v as Capability).label === "string");
}

export type GalleryImage = { src: string; alt: string };
export function gallery(value: unknown): GalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is GalleryImage => !!v && typeof (v as GalleryImage).src === "string");
}

export const statusLabel: Record<ProjectStatus, string> = {
  LIVE: "Live",
  IN_DEVELOPMENT: "In development",
  BETA: "Beta",
  COMPLETED: "Completed",
  MAINTENANCE: "Maintenance",
  ARCHIVED: "Archived",
};

export const categoryLabel: Record<ProjectCategory, string> = {
  WEBSITE: "Websites",
  ANDROID: "Android applications",
  DESKTOP: "Desktop software",
  ACCESSIBILITY: "Accessibility tools",
  ECOMMERCE: "E-commerce",
  TELECOM: "Telecommunications",
  EDTECH: "Educational technology",
  FINTECH: "Financial technology",
  LOGISTICS: "Logistics",
  ENTERTAINMENT: "Entertainment",
  AUTOMATION: "Business automation",
  RESEARCH: "Research and experimental",
};

export const ownershipLabel: Record<Ownership, string> = {
  OWNED: "Tech Vision GH product",
  CLIENT: "Client project",
  COLLABORATION: "Collaboration",
};

export const stageLabel: Record<ResearchStage, string> = {
  FINDING: "Research finding",
  PROTOTYPE: "Prototype",
  PLANNED: "Planned",
  PRODUCTION: "Production-ready",
};

export const capabilityStateLabel: Record<Capability["state"], string> = {
  live: "Live",
  "in-development": "In development",
  planned: "Planned",
};

export function formatDate(d: Date | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(d);
}

export function formatBytes(n: number | null | undefined) {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);
}

export const DIRECTORY: { key: string; label: string; blurb: string }[] = [
  { key: "commerce", label: "Shopping and commerce", blurb: "Buy, sell and book from shops and service providers." },
  { key: "telecom", label: "Telecommunications", blurb: "Mobile data and digital services." },
  { key: "entertainment", label: "Entertainment and recruitment", blurb: "Find, hire and book musicians and studios." },
  { key: "accessible", label: "Accessible computing", blurb: "Free tools for blind and low-vision computer users." },
  { key: "education", label: "Education", blurb: "Accessible courses, school administration and learning." },
  { key: "business", label: "Business management", blurb: "Run sales, stock and staff." },
  { key: "logistics", label: "Logistics", blurb: "Shipping, forwarding and delivery." },
  { key: "operations", label: "Financial and operational management", blurb: "Payments, cash handling and accountability." },
];

/** "From GHS 1,500" or null when no starting price is set. */
export function formatPriceFrom(amount: number | null | undefined, currency = "GHS") {
  if (!amount || amount <= 0) return null;
  return `From ${currency} ${amount.toLocaleString("en-GH")}`;
}

/** A wa.me link with a ready message, or null when no WhatsApp number is set. */
export function whatsappLink(number: string, message?: string) {
  const digits = number.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export const CALL_MESSAGE = "Hello Tech Vision GH, I would like to book a free 15 minute call about a project.";
