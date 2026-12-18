/**
 * 18 December 2026, after the owner's go-ahead:
 * - Filipika (filipika.org), the owner's accessible learning platform, joins the ecosystem. Facts checked on filipika.org that day.
 * - The founder profile gains the education, teaching history and CV from the owner's own CV (contact details and referees left out).
 * Runs once. It only adds or fills; an administrator's later edits are kept.
 */
import type { PrismaClient, Prisma } from "@prisma/client";
import { DEFAULT_SETTINGS } from "../src/lib/site";

export async function seedV3(db: PrismaClient) {
  await db.business.upsert({
    where: { slug: "filipika" },
    update: {},
    create: {
      slug: "filipika",
      name: "Filipika",
      tagline: "Read. Listen. Learn. Digital skills courses built for screen reader users",
      category: "Accessible e-learning",
      ownership: "OWNED",
      statusLabel: "Live",
      websiteUrl: "https://filipika.org/",
      logoUrl: "/brand/filipika-logo.png",
      logoAlt: "Filipika logo: the words Accessibility First beside a green mark",
      directory: "education",
      sortOrder: 5,
      published: true,
      description:
        "Filipika is Tech Vision GH's learning platform for blind and visually impaired people who want to work confidently with a computer. Its courses teach the tools offices use every day, from Windows, Word, Excel, Outlook and PowerPoint to Google Workspace, Zoom and Microsoft Teams, cloud storage, PDFs and simple audio and video editing, each taught through the screen reader rather than the screen. Courses are priced in cedis, with financial aid available.",
      capabilities: [
        { label: "14 course modules, from screen reader basics to audio and video editing", state: "live" },
        { label: "Lessons written for JAWS, NVDA and VoiceOver users", state: "live" },
        { label: "Microsoft Office, Google Workspace, Zoom and Teams for work", state: "live" },
        { label: "Prices in cedis, with financial aid available", state: "live" },
        { label: "Keyboard-first platform built with the visually impaired community", state: "live" },
      ],
      gallery: [
        {
          src: "/screens/filipika-home.webp",
          alt: "Filipika home page on a teal background: Master the Digital World. Secure Your Career, with buttons to start your journey or get started free, beside headphone, book and accessibility icons.",
          caption: "Filipika home page, captured 18 December 2026 from filipika.org.",
        },
      ],
      seoTitle: "Filipika: accessible digital skills courses for screen reader users",
      seoDescription:
        "Filipika, a Tech Vision GH platform, teaches blind and visually impaired learners Windows, Microsoft Office, Google Workspace, Zoom and more through the screen reader. Prices in cedis, financial aid available.",
    },
  });

  // Founder: fill education, journey and CV from the owner's CV. Keeps anything an administrator has written since.
  const row = await db.setting.findUnique({ where: { key: "site" } });
  const current = (row?.value ?? {}) as Record<string, unknown>;
  const founder = { ...((current.founder as Record<string, unknown>) ?? {}) };
  const d = DEFAULT_SETTINGS.founder;
  const isOldEducation = !founder.education || founder.education === "Trained in **Special Education** and **Social Studies**.";
  if (isOldEducation) founder.education = d.education;
  const existing = Array.isArray(founder.milestones) ? (founder.milestones as string[]) : [];
  if (!existing.some((m) => m.includes("Akropong"))) founder.milestones = d.milestones.concat(existing.filter((m) => !d.milestones.includes(m)));
  if (!founder.cv) founder.cv = d.cv;
  founder.show = { ...d.show, ...((founder.show as Record<string, boolean>) ?? {}), cv: true };
  const next = { ...current, founder } as Prisma.InputJsonValue;
  await db.setting.upsert({ where: { key: "site" }, update: { value: next }, create: { key: "site", value: next } });
}
