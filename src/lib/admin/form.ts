import type { FieldDef, ResourceDef } from "./resources";
import { safeUrl } from "../security";

type Data = Record<string, unknown>;

/** Converts a stored value into the text shown in an edit form. */
export function toInput(def: FieldDef, value: unknown): string {
  if (value === null || value === undefined) return "";
  switch (def.type) {
    case "lines":
      return Array.isArray(value) ? value.join("\n") : "";
    case "capabilities":
      return Array.isArray(value) ? value.map((c: { label: string; state: string }) => `${c.label} | ${c.state}`).join("\n") : "";
    case "gallery":
      return Array.isArray(value) ? value.map((g: { src: string; alt: string; caption?: string }) => [g.src, g.alt, g.caption].filter((x) => x !== undefined && x !== "").join(" | ")).join("\n") : "";
    case "date":
      return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
    case "datetime":
      return value instanceof Date ? value.toISOString().slice(0, 16) : String(value).slice(0, 16);
    case "checkbox":
      return value ? "on" : "";
    default:
      return String(value);
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Reads only the fields declared for a resource (prevents mass assignment),
 * validates them and returns data ready for the database.
 */
export function parseForm(res: ResourceDef, fd: FormData): { data: Data; errors: Record<string, string>; values: Record<string, string> } {
  const data: Data = {};
  const errors: Record<string, string> = {};
  const values: Record<string, string> = {};

  for (const def of res.fields) {
    const raw = def.type === "checkbox" ? (fd.get(def.name) ? "on" : "") : String(fd.get(def.name) ?? "");
    values[def.name] = raw;
    const v = raw.trim();
    if (def.required && !v) {
      errors[def.name] = `Enter ${def.label.toLowerCase()}.`;
      continue;
    }
    if (def.max && v.length > def.max) errors[def.name] = `Use at most ${def.max} characters.`;

    switch (def.type) {
      case "checkbox":
        data[def.name] = raw === "on";
        break;
      case "number": {
        if (!v) { data[def.name] = def.name === "assetSize" || def.name === "priceFrom" ? null : 0; break; }
        const n = Number(v.replace(/,/g, ""));
        if (!Number.isInteger(n)) errors[def.name] = "Enter a whole number.";
        else if (def.name === "priceFrom" && n <= 0) errors[def.name] = "Enter a price above zero, or leave it empty.";
        else data[def.name] = n;
        break;
      }
      case "url": {
        if (!v) { data[def.name] = ""; break; }
        const u = safeUrl(v);
        if (!u) errors[def.name] = "Enter a full address starting with https://, or a path starting with /.";
        else data[def.name] = u;
        break;
      }
      case "date":
      case "datetime": {
        if (!v) { data[def.name] = null; break; }
        const d = new Date(def.type === "datetime" && !/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? `${v}:00Z` : v);
        if (Number.isNaN(d.getTime())) errors[def.name] = "Enter a valid date.";
        else data[def.name] = d;
        break;
      }
      case "lines":
        data[def.name] = v.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 100);
        break;
      case "capabilities":
        data[def.name] = v.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
          const [label, state] = l.split("|").map((x) => x.trim());
          const s = ["live", "in-development", "planned"].includes(state) ? state : "in-development";
          return { label, state: s };
        });
        break;
      case "gallery":
        {
          const items = v.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
            const [src, alt = "", caption = ""] = l.split("|").map((x) => x.trim());
            return { src: safeUrl(src), alt, ...(caption ? { caption } : {}) };
          });
          if (items.some((g) => !g.src)) errors[def.name] = "Each line must start with an image address beginning with / or https://.";
          else if (items.some((g) => !g.alt)) errors[def.name] = "Every screenshot needs a text description after the first |.";
          data[def.name] = items.filter((g) => g.src);
        }
        break;
      case "select":
        if (def.options && !def.options.some((o) => o.value === v)) errors[def.name] = "Choose an option from the list.";
        else data[def.name] = v === "" ? (def.name === "researchStage" ? null : "") : v;
        break;
      case "business":
      case "product":
        data[def.name] = v || null;
        break;
      default:
        data[def.name] = v;
    }
  }

  if ("slug" in data && typeof data.slug === "string" && !SLUG.test(data.slug)) {
    errors.slug = "Use lowercase letters, numbers and single hyphens only.";
  }
  if (res.model === "redirect") {
    for (const k of ["fromPath", "toPath"]) {
      const p = String(data[k] ?? "");
      if (!p.startsWith("/") || p.startsWith("//")) errors[k] = "Start with a single /.";
    }
  }
  if (res.model === "project" && data.published && data.confidential) {
    errors.published = "A confidential project cannot be published. Untick Confidential first if it may be shown.";
  }
  if (res.model === "project" && data.published && data.ownership === "CLIENT" && !data.clientApproved) {
    errors.published = "A client project can be published only after the client has approved publication.";
  }
  if (res.model === "testimonial" && data.published && !data.verified) {
    errors.published = "Only testimonials confirmed with the person can be published.";
  }
  if (res.model === "article" && data.status === "SCHEDULED" && !data.publishAt) {
    errors.publishAt = "Choose when this item should be published.";
  }
  if (res.model === "release" && data.assetUrl && !/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//.test(String(data.assetUrl))) {
    errors.assetUrl = "Download files must be GitHub release files (github.com/owner/repository/releases/download/...).";
  }
  return { data, errors, values };
}
