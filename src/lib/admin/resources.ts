import { categoryLabel, DIRECTORY, ownershipLabel, stageLabel, statusLabel } from "../content";

export type FieldType =
  | "text" | "textarea" | "markdown" | "url" | "select" | "checkbox" | "date" | "datetime" | "number"
  | "lines" | "capabilities" | "gallery" | "business" | "product";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  options?: { value: string; label: string }[];
  max?: number;
  group?: string;
};

export type ResourceDef = {
  key: string;
  model: "business" | "project" | "service" | "product" | "release" | "article" | "testimonial" | "redirect" | "lesson";
  label: string;
  singular: string;
  titleField: string;
  publicPath?: (r: Record<string, unknown>) => string | null;
  listColumns: { name: string; label: string }[];
  fields: FieldDef[];
  adminOnlyDelete?: boolean;
};

const opts = (rec: Record<string, string>) => Object.entries(rec).map(([value, label]) => ({ value, label }));
const DIR_OPTIONS = [{ value: "", label: "Not listed in the product directory" }, ...DIRECTORY.map((d) => ({ value: d.key, label: d.label }))];
const GALLERY_HINT = "One screenshot per line: image address | text description | caption (optional). Upload images in Media library. Never include customer data.";
const SEO: FieldDef[] = [
  { name: "seoTitle", label: "Search title", type: "text", max: 70, group: "Search and sharing", hint: "Up to about 60 characters. Leave empty to use the name." },
  { name: "seoDescription", label: "Search description", type: "textarea", max: 320, group: "Search and sharing", hint: "One or two sentences, about 150 characters." },
];

export const RESOURCES: ResourceDef[] = [
  {
    key: "businesses", model: "business", label: "Business profiles", singular: "business", titleField: "name",
    publicPath: (r) => `/ecosystem/${r.slug}`,
    listColumns: [{ name: "name", label: "Name" }, { name: "statusLabel", label: "Status" }, { name: "published", label: "Published" }],
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Web address name (slug)", type: "text", required: true, hint: "Lowercase letters, numbers and hyphens." },
      { name: "tagline", label: "Tagline", type: "text" },
      { name: "description", label: "Description", type: "textarea", required: true },
      { name: "category", label: "Product category", type: "text" },
      { name: "ownership", label: "Relationship", type: "select", options: opts(ownershipLabel) },
      { name: "partnerCredit", label: "Partner credit or acknowledgement", type: "text", hint: "For a collaboration, the partner's name. For your own product, an acknowledgement shown separately." },
      { name: "statusLabel", label: "Status label", type: "text", hint: "For example Live, Beta or In development." },
      { name: "websiteUrl", label: "Website", type: "url" },
      { name: "logoUrl", label: "Logo image address", type: "url" },
      { name: "logoAlt", label: "Logo text alternative", type: "text" },
      { name: "capabilities", label: "Capabilities", type: "capabilities", hint: "One per line: capability | live, in-development or planned" },
      { name: "gallery", label: "Screenshots", type: "gallery", hint: GALLERY_HINT },
      { name: "directory", label: "Product directory category", type: "select", options: DIR_OPTIONS },
      { name: "appUrl", label: "Official app download page", type: "url", hint: "Only an official page or verified store listing." },
      { name: "appSummary", label: "App details", type: "text", hint: "For example: Android app 2.2.0 (5.9 MB, Android 9 or newer)." },
      { name: "supportUrl", label: "Support link", type: "url" },
      { name: "sortOrder", label: "Order", type: "number" },
      { name: "published", label: "Published", type: "checkbox" },
      ...SEO,
    ],
  },
  {
    key: "projects", model: "project", label: "Projects and case studies", singular: "project", titleField: "name",
    publicPath: (r) => `/projects/${r.slug}`,
    listColumns: [{ name: "name", label: "Name" }, { name: "ownership", label: "Type" }, { name: "status", label: "Status" }, { name: "published", label: "Published" }, { name: "confidential", label: "Confidential" }],
    fields: [
      { name: "name", label: "Project name", type: "text", required: true, group: "Basics" },
      { name: "slug", label: "Web address name (slug)", type: "text", required: true, group: "Basics" },
      { name: "summary", label: "Project description", type: "textarea", required: true, group: "Basics" },
      { name: "ownership", label: "Ownership", type: "select", options: opts(ownershipLabel), group: "Basics", hint: "Client projects are owned by the client, even though we built them." },
      { name: "clientName", label: "Client or product owner", type: "text", group: "Basics" },
      { name: "clientApproved", label: "Client has approved publication", type: "checkbox", group: "Basics", hint: "Required before a client project can be published." },
      { name: "confidential", label: "Confidential: keep this project internal", type: "checkbox", group: "Basics", hint: "Confidential projects can never be published and are hidden from the public site and search." },
      { name: "logoUrl", label: "Client-approved logo address", type: "url", group: "Basics" },
      { name: "logoAlt", label: "Logo text alternative", type: "text", group: "Basics" },
      { name: "directory", label: "Product directory category", type: "select", options: DIR_OPTIONS, group: "Basics" },
      { name: "businessId", label: "Part of ecosystem business", type: "business", group: "Basics" },
      { name: "industry", label: "Industry", type: "text", group: "Basics" },
      { name: "country", label: "Country", type: "text", group: "Basics" },
      { name: "category", label: "Category", type: "select", options: opts(categoryLabel), group: "Basics" },
      { name: "status", label: "Development status", type: "select", options: opts(statusLabel), group: "Basics" },
      { name: "launchDate", label: "Launch date", type: "date", group: "Basics" },
      { name: "technologies", label: "Technologies", type: "lines", hint: "One per line.", group: "Basics" },
      { name: "features", label: "Key features", type: "lines", hint: "One per line.", group: "Basics" },
      { name: "problem", label: "Business or user problem", type: "markdown", group: "Case study" },
      { name: "objectives", label: "Objectives", type: "markdown", group: "Case study" },
      { name: "requirements", label: "Project requirements", type: "markdown", group: "Case study" },
      { name: "approach", label: "Development approach", type: "markdown", group: "Case study" },
      { name: "architecture", label: "System architecture overview", type: "markdown", group: "Case study", hint: "No credentials, internal hostnames or exploitable details." },
      { name: "decisions", label: "Key technical decisions", type: "markdown", group: "Case study" },
      { name: "experience", label: "User experience", type: "markdown", group: "Case study" },
      { name: "accessibility", label: "Accessibility implementation", type: "markdown", group: "Case study" },
      { name: "challenges", label: "Technical challenges", type: "markdown", group: "Case study" },
      { name: "solutions", label: "Solutions implemented", type: "markdown", group: "Case study" },
      { name: "outcomes", label: "Verified outcomes", type: "markdown", group: "Case study", hint: "Only results you can show evidence for." },
      { name: "websiteUrl", label: "Website", type: "url", group: "Links and media" },
      { name: "downloadUrl", label: "Download link", type: "url", group: "Links and media" },
      { name: "repoUrl", label: "Public repository", type: "url", group: "Links and media", hint: "Public repositories only." },
      { name: "videoUrl", label: "Demonstration video (YouTube)", type: "url", group: "Links and media" },
      { name: "coverImage", label: "Cover image address", type: "url", group: "Links and media" },
      { name: "coverAlt", label: "Cover image text alternative", type: "text", group: "Links and media" },
      { name: "gallery", label: "Screenshots", type: "gallery", group: "Links and media", hint: GALLERY_HINT },
      { name: "relatedServices", label: "Related services", type: "lines", group: "Links and media", hint: "Service web address names (slugs), one per line, for example ecommerce-development." },
      { name: "needsReview", label: "Notes for administrators", type: "textarea", group: "Publishing" },
      { name: "featured", label: "Feature on the home page", type: "checkbox", group: "Publishing" },
      { name: "sortOrder", label: "Order", type: "number", group: "Publishing" },
      { name: "published", label: "Published", type: "checkbox", group: "Publishing" },
      ...SEO,
    ],
  },
  {
    key: "services", model: "service", label: "Services", singular: "service", titleField: "name",
    publicPath: (r) => `/services/${r.slug}`,
    listColumns: [{ name: "name", label: "Name" }, { name: "published", label: "Published" }],
    fields: [
      { name: "name", label: "Service name", type: "text", required: true },
      { name: "slug", label: "Web address name (slug)", type: "text", required: true },
      { name: "summary", label: "Summary", type: "textarea", required: true },
      { name: "audience", label: "Intended customers", type: "textarea", required: true },
      { name: "deliverables", label: "Deliverables", type: "lines", hint: "One per line." },
      { name: "process", label: "Development process", type: "lines", hint: "One step per line." },
      { name: "paymentOptions", label: "Payment arrangements", type: "textarea", hint: "For example instalments by milestone." },
      { name: "priceFrom", label: "Starting price", type: "number", group: "Price", hint: "Whole number, for example 1500. Shown as \"From GHS 1,500\". Leave empty to show no price." },
      { name: "priceCurrency", label: "Price currency", type: "select", group: "Price", options: [{ value: "GHS", label: "Ghana cedis (GHS)" }, { value: "USD", label: "US dollars (USD)" }] },
      { name: "priceNote", label: "Price note", type: "text", group: "Price", max: 120, hint: "Optional, for example \"for a five page website\"." },
      { name: "body", label: "More detail", type: "markdown" },
      { name: "sortOrder", label: "Order", type: "number" },
      { name: "published", label: "Published", type: "checkbox" },
      ...SEO,
    ],
  },
  {
    key: "products", model: "product", label: "Software products", singular: "product", titleField: "name",
    publicPath: (r) => `/downloads/${r.slug}`,
    listColumns: [{ name: "name", label: "Name" }, { name: "stage", label: "Stage" }, { name: "published", label: "Published" }],
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Web address name (slug)", type: "text", required: true },
      { name: "summary", label: "Summary", type: "textarea", required: true },
      { name: "platform", label: "Platform", type: "text" },
      { name: "stage", label: "Stage", type: "text", hint: "Stable, Beta, Prototype…" },
      { name: "githubRepo", label: "Public GitHub repository", type: "text", hint: "owner/name. Releases are synchronised from here. Never a private repository." },
      { name: "autoPublish", label: "Publish synchronised releases automatically", type: "checkbox", hint: "Only normal (not pre-release) GitHub releases with an installer that has a SHA-256 checksum are published automatically. Others wait for approval." },
      { name: "distribution", label: "How it is distributed", type: "select", options: [{ value: "standalone", label: "Separate download" }, { value: "included", label: "Included in another product" }] },
      { name: "includedIn", label: "Included in (product slug)", type: "text", hint: "For example kasa-screen-reader." },
      { name: "logoUrl", label: "Logo address", type: "url" },
      { name: "logoAlt", label: "Logo text alternative", type: "text" },
      { name: "gallery", label: "Screenshots", type: "gallery", hint: GALLERY_HINT },
      { name: "videoUrl", label: "Demonstration video (YouTube)", type: "url" },
      { name: "transcript", label: "Video transcript", type: "markdown" },
      { name: "storeListingUrl", label: "Official store listing", type: "url", hint: "For example the NVDA Add-on Store. Verified listings only." },
      { name: "storeListingLabel", label: "Store listing name", type: "text" },
      { name: "directory", label: "Product directory category", type: "select", options: DIR_OPTIONS },
      { name: "license", label: "Licence", type: "text" },
      { name: "body", label: "Description and features", type: "markdown" },
      { name: "systemRequirements", label: "System requirements", type: "markdown" },
      { name: "installation", label: "Installation instructions", type: "markdown" },
      { name: "knownIssues", label: "Known issues", type: "markdown" },
      { name: "signatureInfo", label: "Digital signature and integrity", type: "markdown" },
      { name: "docsUrl", label: "Documentation link", type: "url" },
      { name: "supportUrl", label: "Bug report link", type: "url" },
      { name: "sortOrder", label: "Order", type: "number" },
      { name: "published", label: "Published", type: "checkbox" },
      ...SEO,
    ],
  },
  {
    key: "releases", model: "release", label: "Software releases", singular: "release", titleField: "version",
    listColumns: [{ name: "product", label: "Product" }, { name: "version", label: "Version" }, { name: "channel", label: "Channel" }, { name: "approved", label: "Published" }, { name: "withdrawn", label: "Withdrawn" }, { name: "downloads", label: "Downloads via this site" }],
    fields: [
      { name: "productId", label: "Product", type: "product", required: true },
      { name: "version", label: "Version", type: "text", required: true },
      { name: "title", label: "Title", type: "text" },
      { name: "channel", label: "Channel", type: "select", options: [{ value: "STABLE", label: "Release" }, { value: "BETA", label: "Pre-release for testers" }] },
      { name: "publishedAt", label: "Release date", type: "datetime", required: true },
      { name: "notes", label: "Release notes", type: "markdown" },
      { name: "pageUrl", label: "Release page", type: "url" },
      { name: "assetUrl", label: "Download file address", type: "url", hint: "Must be on github.com." },
      { name: "assetName", label: "File name", type: "text" },
      { name: "assetSize", label: "File size in bytes", type: "number" },
      { name: "sha256", label: "SHA-256 checksum", type: "text" },
      { name: "osSupport", label: "Works on", type: "text", hint: "For example Windows 10 and 11, 64-bit." },
      { name: "approved", label: "Published (approved)", type: "checkbox" },
      { name: "withdrawn", label: "Withdrawn", type: "checkbox", hint: "Hides the release and stops downloads, but keeps the record." },
    ],
  },
  {
    key: "articles", model: "article", label: "Articles, courses and research", singular: "article", titleField: "title",
    publicPath: (r) => (r.type === "RESEARCH" ? `/accessibility-innovation/research/${r.slug}` : `/learn/${r.slug}`),
    listColumns: [{ name: "title", label: "Title" }, { name: "type", label: "Type" }, { name: "status", label: "Status" }, { name: "publishAt", label: "Publish date" }],
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Web address name (slug)", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: opts({ ARTICLE: "Article", RESEARCH: "Research publication", COURSE: "Course", GUIDE: "Guide or documentation", ANNOUNCEMENT: "Announcement" }) },
      { name: "researchStage", label: "Research stage", type: "select", options: [{ value: "", label: "Not research" }, ...opts(stageLabel)] },
      { name: "category", label: "Category", type: "text" },
      { name: "author", label: "Author", type: "text" },
      { name: "excerpt", label: "Summary", type: "textarea", required: true },
      { name: "body", label: "Content", type: "markdown", required: true },
      { name: "coverImage", label: "Cover image address", type: "url" },
      { name: "coverAlt", label: "Cover image text alternative", type: "text" },
      { name: "videoUrl", label: "Video (YouTube)", type: "url" },
      { name: "transcript", label: "Video transcript", type: "markdown", hint: "Required for every video." },
      { name: "isPaid", label: "Paid course", type: "checkbox" },
      { name: "priceLabel", label: "Price", type: "text", hint: "For example GHS 300." },
      { name: "status", label: "Status", type: "select", options: opts({ DRAFT: "Draft", SCHEDULED: "Scheduled", PUBLISHED: "Published", ARCHIVED: "Archived" }) },
      { name: "publishAt", label: "Publish date and time", type: "datetime", hint: "Needed for scheduled items." },
      ...SEO,
    ],
  },
  {
    key: "lessons", model: "lesson", label: "Course lessons", singular: "lesson", titleField: "title",
    publicPath: (r) => `/learn/${r.courseSlug}/${r.id}`,
    listColumns: [{ name: "title", label: "Title" }, { name: "courseSlug", label: "Course" }, { name: "position", label: "Order" }, { name: "published", label: "Published" }],
    fields: [
      { name: "courseSlug", label: "Course (web address name of the course)", type: "text", required: true, hint: "Create the course first under Articles, courses and research, with type Course." },
      { name: "title", label: "Lesson title", type: "text", required: true },
      { name: "position", label: "Order in the course", type: "number" },
      { name: "body", label: "Lesson content", type: "markdown", required: true },
      { name: "videoUrl", label: "Video (YouTube)", type: "url" },
      { name: "transcript", label: "Video transcript", type: "markdown", hint: "Required for every video." },
      { name: "fileUrl", label: "Downloadable material address", type: "url", hint: "Accessible PDF, Word or text file." },
      { name: "fileLabel", label: "Download description", type: "text", hint: "For example: Lesson notes, accessible PDF, 120 KB." },
      { name: "published", label: "Published", type: "checkbox" },
    ],
  },
  {
    key: "testimonials", model: "testimonial", label: "Testimonials", singular: "testimonial", titleField: "name",
    listColumns: [{ name: "name", label: "Name" }, { name: "verified", label: "Verified" }, { name: "published", label: "Published" }],
    fields: [
      { name: "name", label: "Person's name", type: "text", required: true },
      { name: "role", label: "Role and organisation", type: "text" },
      { name: "quote", label: "Testimonial", type: "textarea", required: true },
      { name: "projectRef", label: "Related project", type: "text", hint: "The project's web address name (slug), for example netwave-store, so the quote also shows on that case study." },
      { name: "verified", label: "Confirmed with the person, who approved publication", type: "checkbox" },
      { name: "published", label: "Published", type: "checkbox", hint: "Only verified testimonials can be published." },
    ],
  },
  {
    key: "redirects", model: "redirect", label: "Redirects", singular: "redirect", titleField: "fromPath",
    listColumns: [{ name: "fromPath", label: "Old address" }, { name: "toPath", label: "New address" }, { name: "hits", label: "Uses" }],
    fields: [
      { name: "fromPath", label: "Old address (path)", type: "text", required: true, hint: "Starts with /, for example /old-page" },
      { name: "toPath", label: "New address (path)", type: "text", required: true, hint: "Starts with /" },
      { name: "permanent", label: "Permanent (301/308)", type: "checkbox" },
    ],
  },
];

export function getResource(key: string) {
  return RESOURCES.find((r) => r.key === key) ?? null;
}
