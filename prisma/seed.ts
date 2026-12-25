/**
 * Seeds verified content gathered in the December 2026 audit (see docs/MIGRATION_REPORT.md).
 * Re-running is safe: records are upserted by slug and existing edits are NOT overwritten.
 * Anything not verified is created unpublished with a note for the administrator.
 */
import { PrismaClient, type Prisma } from "@prisma/client";

const db = new PrismaClient();

const PROCESS = [
  "Discovery call to understand the problem, users and constraints",
  "Written scope with milestones, price and payment schedule",
  "Design and prototype reviewed with you, including keyboard and screen reader checks",
  "Development in short stages with a working preview you can test",
  "Testing on real devices, accessibility review and launch",
  "Handover with documentation and an agreed support period",
];

async function upsertBusiness(data: Prisma.BusinessCreateInput) {
  await db.business.upsert({ where: { slug: data.slug }, create: data, update: {} });
}
async function upsertProject(input: Omit<Prisma.ProjectCreateInput, "gallery"> & { gallery?: Prisma.InputJsonValue }) {
  const data: Prisma.ProjectCreateInput = { gallery: [], ...input };
  await db.project.upsert({ where: { slug: data.slug }, create: data, update: {} });
}
async function upsertService(data: Prisma.ServiceCreateInput) {
  await db.service.upsert({ where: { slug: data.slug }, create: data, update: {} });
}
async function upsertArticle(data: Prisma.ArticleCreateInput) {
  await db.article.upsert({ where: { slug: data.slug }, create: data, update: {} });
}

async function main() {
  // Each step runs once per database. Later deploys never re-create content an administrator deleted.
  if (!(await db.setting.findUnique({ where: { key: "seed:v1" } }))) await seedV1();
  if (!(await db.setting.findUnique({ where: { key: "seed:v2" } }))) {
    const { seedV2 } = await import("./seed-v2");
    await seedV2(db);
    await db.setting.create({ data: { key: "seed:v2", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "seed:v3" } }))) {
    const { seedV3 } = await import("./seed-v3");
    await seedV3(db);
    await db.setting.create({ data: { key: "seed:v3", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "seed:v4" } }))) {
    const { seedV4 } = await import("./seed-v4");
    await seedV4(db);
    await db.setting.create({ data: { key: "seed:v4", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "academy-content:v1" } }))) {
    const { seedAcademyContent } = await import("./seed-academy-content");
    if (await seedAcademyContent(db)) await db.setting.create({ data: { key: "academy-content:v1", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "academy-content:v2" } }))) {
    const { seedAcademyContentV2 } = await import("./seed-academy-content");
    if (await seedAcademyContentV2(db)) await db.setting.create({ data: { key: "academy-content:v2", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "academy-instructor:v1" } }))) {
    await db.course.updateMany({ data: { instructorName: "Tech Vision GH" } });
    await db.setting.create({ data: { key: "academy-instructor:v1", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "remove-filipika:v1" } }))) {
    const { removeFilipika } = await import("./seed-remove-filipika");
    await removeFilipika(db);
    await db.setting.create({ data: { key: "remove-filipika:v1", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "tidy-releases:v1" } }))) {
    const { tidyReleases } = await import("./seed-tidy-releases");
    await tidyReleases(db);
    await db.setting.create({ data: { key: "tidy-releases:v1", value: { at: new Date().toISOString() } } });
  }
  if (!(await db.setting.findUnique({ where: { key: "free-lessons:v1" } }))) {
    const { setFreeLessons } = await import("./seed-free-lessons");
    await setFreeLessons(db);
    await db.setting.create({ data: { key: "free-lessons:v1", value: { at: new Date().toISOString() } } });
  }
  console.log("Seed up to date.");
}

async function seedV1() {
  // ---------------- Ecosystem ----------------
  await upsertBusiness({
    slug: "netwave-solution",
    name: "Netwave Solution",
    tagline: "Mobile data and digital services in one wallet",
    category: "Telecommunications and business services",
    ownership: "OWNED",
    statusLabel: "Live",
    websiteUrl: "https://netwavesolution.net/",
    sortOrder: 1,
    published: true,
    description:
      "Netwave Solution lets customers in Ghana buy mobile data for MTN, Telecel and AirtelTigo from a single wallet, with automated delivery that runs around the clock. The same wallet is used for social media boosting.",
    capabilities: [
      { label: "Data bundles for MTN, Telecel and AirtelTigo", state: "live" },
      { label: "One digital wallet for all services", state: "live" },
      { label: "Automated order processing, 24 hours a day", state: "live" },
      { label: "Social media boosting", state: "live" },
    ],
    seoTitle: "Netwave Solution: MTN, Telecel and AirtelTigo data in Ghana",
    seoDescription: "Netwave Solution, a Tech Vision GH business, delivers mobile data bundles for all major Ghanaian networks from one wallet with automated, around-the-clock processing.",
  });

  await upsertBusiness({
    slug: "netwave-store",
    name: "Netwave Store",
    tagline: "A marketplace for products, services, rentals and repairs",
    category: "Digital marketplace",
    ownership: "OWNED",
    statusLabel: "Live",
    websiteUrl: "https://netwavestore.com/",
    sortOrder: 2,
    published: true,
    description:
      "Netwave Store connects shoppers with independent shops, mainly in Ghana and some abroad. Customers can buy physical products, book services, rentals and repairs, request quotations from nearby businesses and message sellers before paying.",
    capabilities: [
      { label: "Multi-vendor marketplace with individual shop storefronts", state: "live" },
      { label: "Products, bookable services, rentals and repairs", state: "live" },
      { label: "Quotation requests to nearby businesses", state: "live" },
      { label: "Wholesale and bulk pricing", state: "live" },
      { label: "Seller identity checks for verified sellers", state: "live" },
      { label: "Buyer protection for eligible orders paid through the store", state: "live" },
      { label: "Card, Mobile Money (MTN MoMo, Telecel Cash, AT Money), direct and pay-on-delivery payments", state: "live" },
      { label: "Order tracking", state: "live" },
      { label: "Jobs at shops", state: "live" },
      { label: "Shop by country", state: "live" },
      { label: "Support assistant with handover to a person", state: "live" },
      { label: "Android app", state: "live" },
    ],
    seoTitle: "Netwave Store: Ghana's marketplace for shops, services and rentals",
    seoDescription: "Netwave Store, built and operated by Tech Vision GH, is a multi-vendor marketplace with verified sellers, buyer protection and Mobile Money payments.",
  });

  await upsertBusiness({
    slug: "netwave-gig-connect",
    name: "Netwave Gig Connect",
    tagline: "Watch, compare and book musicians across Ghana",
    category: "Entertainment and talent",
    ownership: "OWNED",
    statusLabel: "Live",
    partnerCredit: "With thanks to Anointed Music and its community for their support.",
    websiteUrl: "https://gig.netwavesolution.net/",
    sortOrder: 3,
    published: true,
    description:
      "Netwave Gig Connect helps event organisers find and book DJs, MCs, live bands, singers, instrumentalists, sound engineers and recording studios. Musicians build portfolios with performance videos and apply for gigs, and payments are held until the booking is fulfilled.",
    capabilities: [
      { label: "Performance video discovery", state: "live" },
      { label: "Search by service: DJs, MCs, bands, singers, keyboardists, drummers, guitarists, horn players, sound engineers", state: "live" },
      { label: "Recording studio listings", state: "live" },
      { label: "Gig market where musicians apply for gigs", state: "live" },
      { label: "Booking management", state: "live" },
      { label: "In-app chat", state: "live" },
      { label: "Musician portfolios", state: "live" },
      { label: "Payments in Ghana cedis held until the gig is fulfilled", state: "live" },
      { label: "Android app", state: "live" },
    ],
    seoTitle: "Netwave Gig Connect: book DJs, bands and musicians in Ghana",
    seoDescription: "Find, watch and book DJs, MCs, bands, instrumentalists and studios across Ghana, with payment held until the gig is fulfilled.",
  });

  await upsertBusiness({
    slug: "kasa",
    name: "Kasa",
    tagline: "Screen reader, voice assistant and browser for blind and low-vision people",
    category: "Assistive technology",
    ownership: "OWNED",
    statusLabel: "Beta",
    websiteUrl: "",
    sortOrder: 4,
    published: true,
    description:
      "Kasa means \"speak\" in Twi. The Kasa family is a free, open-source screen reader for Windows 10 and 11 with a built-in voice assistant and an accessible browser, made in Ghana for people at home and at work.",
    capabilities: [
      { label: "Kasa Screen Reader (beta)", state: "live" },
      { label: "Kasa Assistant voice commands (beta)", state: "live" },
      { label: "Kasa Browser (beta)", state: "live" },
      { label: "Braille, magnifier and screen curtain", state: "planned" },
    ],
    seoTitle: "Kasa: a free screen reader for Windows, made in Ghana",
    seoDescription: "Kasa Screen Reader, Kasa Assistant and Kasa Browser: free, open-source assistive technology for blind and low-vision Windows users.",
  });

  const netwave = await db.business.findUniqueOrThrow({ where: { slug: "netwave-solution" } });
  const store = await db.business.findUniqueOrThrow({ where: { slug: "netwave-store" } });
  const gig = await db.business.findUniqueOrThrow({ where: { slug: "netwave-gig-connect" } });
  const kasa = await db.business.findUniqueOrThrow({ where: { slug: "kasa" } });

  // ---------------- Projects ----------------
  await upsertProject({
    slug: "kasa-screen-reader",
    name: "Kasa Screen Reader",
    summary: "A free, open-source screen reader for Windows 10 and 11 that reads Office, browsers, WhatsApp Desktop and the command line, with offline speech, OCR and a voice assistant.",
    ownership: "OWNED",
    industry: "Assistive technology",
    category: "ACCESSIBILITY",
    status: "BETA",
    technologies: ["Python", "Windows accessibility APIs", "SAPI5 and OneCore speech", "Inno Setup", "Ollama (optional)", "Moonshine speech recognition"],
    features: [
      "Speech with Windows voices, Eloquence (user's own licensed copy) and offline natural voices",
      "Pronunciation dictionary with Ghanaian names and places",
      "Focus reading in Windows, File Explorer, Office, Chrome, Edge and web-view apps",
      "Browse mode with quick navigation keys for web pages",
      "WhatsApp Desktop messages, typing and recording status, voice notes and media",
      "PowerShell, Command Prompt and Windows Terminal output",
      "OCR and optional AI image descriptions, on the computer or with the user's own cloud key",
      "Self-updating installer that keeps settings",
    ],
    problem: "Commercial screen readers are expensive for many blind people in Ghana, and free options do not always handle the apps people depend on locally, such as WhatsApp Desktop, or pronounce Ghanaian names correctly.",
    objectives: "Give blind and low-vision Windows users a free screen reader that works with everyday software at home and at work, respects privacy, and runs well on modest computers and connections.",
    approach: "Kasa is built in the open and released often, with frequent small updates delivered through its built-in updater. Large optional parts, such as natural voices and the vision pack, download only when a person first needs them, with permission, and are checked against fixed fingerprints.",
    architecture: "A Windows desktop application in Python that reads focus and web content through Windows accessibility interfaces, speaks through SAPI5, OneCore or Eloquence, and uses optional local models for speech recognition, OCR and descriptions. A build script produces the installer with Inno Setup, and releases are published on GitHub.",
    accessibility: "Kasa is itself an accessibility tool. Password fields are never read, sent or logged, and the diagnostic log records control types and timings, never names or text.",
    challenges: "Keeping the installer small for slow connections while offering neural voices and handwriting recognition that each weigh 100 MB or more.",
    solutions: "On-demand packs with fingerprint checks, kept across updates and removed on uninstall.",
    repoUrl: "https://github.com/TechVisionGh/kasa-screen-reader",
    downloadUrl: "/downloads/kasa-screen-reader",
    featured: true,
    published: true,
    clientApproved: true,
    sortOrder: 1,
    business: { connect: { id: kasa.id } },
    seoTitle: "Kasa Screen Reader case study: a free Windows screen reader from Ghana",
    seoDescription: "How Tech Vision GH built Kasa, an open-source Windows screen reader with offline voices, OCR, WhatsApp support and a voice assistant.",
  });

  await upsertProject({
    slug: "chat-media-access",
    name: "Chat Media Access",
    summary: "An NVDA add-on that announces WhatsApp messages and chat activity, reads voice-note details and transcripts, and describes images on request without sending chat content anywhere.",
    ownership: "OWNED",
    industry: "Assistive technology",
    category: "ACCESSIBILITY",
    status: "LIVE",
    launchDate: new Date("2026-12-06"),
    technologies: ["Python", "NVDA add-on API", "Ollama with Gemma 3 (optional, on the computer)"],
    features: [
      "Announces new messages and chat activity in WhatsApp Desktop and WhatsApp Web",
      "NVDA+F6 reads the newest message in the open conversation",
      "NVDA+F8 opens a command menu for detection, announcements, history, transcripts and descriptions",
      "Voice-note sender and duration, and accessible transcript reading",
      "On-demand local image descriptions",
      "Works with recognised WhatsApp Web and ChatGPT conversations in Chrome and Edge",
    ],
    problem: "WhatsApp Desktop updates repeatedly broke screen reader workflows, leaving blind users unaware of new messages or unable to tell what media had been shared.",
    objectives: "Make WhatsApp conversations dependable with NVDA, keep all chat content on the user's computer, and avoid repeated or noisy announcements.",
    approach: "A focused NVDA add-on with a keyboard command menu, released with a user guide and tested on Windows by Tech Vision GH.",
    accessibility: "All features are keyboard-driven. Version 1.0.1 stopped messages being announced again while scrolling and filtered duplicate accessibility rows to reduce verbosity.",
    challenges: "WhatsApp exposes its interface differently between Desktop and Web and between releases, and background chats are only available while the app exposes them.",
    solutions: "Verification of the focused conversation before monitoring, duplicate filtering and holding announcements during typing pauses.",
    repoUrl: "https://github.com/TechVisionGh/tech_addon",
    downloadUrl: "/downloads/chat-media-access",
    featured: true,
    published: true,
    clientApproved: true,
    sortOrder: 2,
    business: { connect: { id: kasa.id } },
    seoTitle: "Chat Media Access: WhatsApp accessibility add-on for NVDA",
    seoDescription: "Chat Media Access by Tech Vision GH makes WhatsApp Desktop and Web usable with NVDA: message announcements, voice notes, transcripts and private image descriptions.",
  });

  await upsertProject({
    slug: "netwave-solution",
    name: "Netwave Solution",
    summary: "A data-bundle and digital services platform for Ghana with one wallet for MTN, Telecel and AirtelTigo and automated delivery.",
    ownership: "OWNED",
    industry: "Telecommunications",
    category: "TELECOM",
    status: "LIVE",
    technologies: ["JavaScript", "Payment integration", "Automated order processing"],
    features: ["Data bundles for all major Ghanaian networks", "Wallet top-up and spending", "24/7 automated order processing", "Social media boosting"],
    problem: "Buying data across different networks is fragmented, and small resellers need dependable automation.",
    objectives: "One account and wallet for every network, with orders fulfilled automatically at any hour.",
    websiteUrl: "https://netwavesolution.net/",
    featured: true,
    published: true,
    clientApproved: true,
    sortOrder: 3,
    needsReview: "Confirm which of these are live before adding them: agent and reseller accounts, bulk SMS, business registration services, branded reseller stores, administrative reporting.",
    business: { connect: { id: netwave.id } },
    seoTitle: "Netwave Solution: automated data bundle platform for Ghana",
    seoDescription: "Case study of Netwave Solution, Tech Vision GH's wallet-based platform for MTN, Telecel and AirtelTigo data with automated delivery.",
  });

  await upsertProject({
    slug: "netwave-store",
    name: "Netwave Store",
    summary: "A multi-vendor marketplace for products, services, rentals and repairs with verified sellers, buyer protection and Mobile Money payments.",
    ownership: "OWNED",
    industry: "E-commerce",
    category: "ECOMMERCE",
    status: "LIVE",
    technologies: ["Web platform", "Android app", "Mobile Money and card payments"],
    features: [
      "Shop storefronts for independent sellers",
      "Bookable services, rentals and repairs",
      "Quotation requests and wholesale pricing",
      "Seller identity verification",
      "Buyer protection for eligible orders",
      "Order tracking and jobs at shops",
    ],
    problem: "Small businesses in Ghana need an online shop front and trusted payments without building their own e-commerce systems.",
    objectives: "Give shops a storefront, let buyers pay with the methods they already use, and build trust with verification and buyer protection.",
    websiteUrl: "https://netwavestore.com/",
    featured: true,
    published: true,
    clientApproved: true,
    sortOrder: 4,
    business: { connect: { id: store.id } },
    seoTitle: "Netwave Store case study: a Ghanaian multi-vendor marketplace",
    seoDescription: "How Tech Vision GH built and operates Netwave Store, a marketplace with verified sellers, buyer protection and Mobile Money payments.",
  });

  await upsertProject({
    slug: "netwave-gig-connect",
    name: "Netwave Gig Connect",
    summary: "A talent platform where organisers watch performances, compare prices and book musicians, DJs and studios, with payment held until the gig is fulfilled.",
    ownership: "OWNED",
    industry: "Entertainment",
    category: "ENTERTAINMENT",
    status: "LIVE",
    technologies: ["Web platform", "Android app", "Escrow-style payment holding"],
    features: ["Performance video discovery", "Gig market and applications", "Bookings and chat", "Musician portfolios", "Payment held until fulfilment"],
    problem: "Event organisers struggle to judge musicians before booking, and musicians risk not being paid.",
    objectives: "Let organisers hear and compare talent first, and protect both sides by holding payment until the session ends.",
    websiteUrl: "https://gig.netwavesolution.net/",
    published: true,
    clientApproved: true,
    sortOrder: 5,
    business: { connect: { id: gig.id } },
    seoTitle: "Netwave Gig Connect case study: booking musicians in Ghana",
    seoDescription: "How Tech Vision GH built Netwave Gig Connect for discovering and booking DJs, bands and instrumentalists with protected payments.",
  });

  // Client projects: unpublished until the client approves publication.
  await upsertProject({
    slug: "go-drops-logistics",
    name: "Go Drops Logistics",
    summary: "A catalogue e-commerce and international shipping platform for goods sourced from China, with warehouses, inventory, multi-currency pricing, shipping rates and customs rules.",
    clientName: "Go Drops Logistics",
    ownership: "CLIENT",
    industry: "Logistics",
    country: "Ghana",
    category: "LOGISTICS",
    status: "IN_DEVELOPMENT",
    technologies: ["Next.js", "TypeScript", "PostgreSQL", "Paystack", "Stripe"],
    features: [
      "Product catalogue with CSV import",
      "Warehouses and inventory receiving",
      "Live or manual currency rates",
      "Shipping zones with per-kilogram rates",
      "Customs rules with source notes",
      "Card, Paystack and bank-transfer payments",
    ],
    approach: "Nothing commercial is pre-filled: the business enters verified shipping and customs rates itself, and anything unverified shows customers a manual assessment notice.",
    published: true,
    clientApproved: true,
    needsReview: "Client approved publication (17 December 2026). Add approved screenshots when available.",
    seoTitle: "Go Drops Logistics: e-commerce and international shipping platform",
    seoDescription: "A catalogue e-commerce and shipping platform with inventory, multi-currency pricing and customs rules, developed by Tech Vision GH.",
  });

  await upsertProject({
    slug: "prime-farms",
    name: "Prime Farms",
    summary: "Payments and staff accountability for a poultry farm: cash and Mobile Money at the till, cashier identity checks, and shift and location tracking for managers.",
    clientName: "Prime Farms",
    ownership: "CLIENT",
    industry: "Agriculture",
    category: "FINTECH",
    status: "IN_DEVELOPMENT",
    technologies: ["Kotlin", "Jetpack Compose", "Supabase", "PostgreSQL"],
    features: ["Cash and Mobile Money payments at the till", "Cashier identity checks", "Shift and location tracking", "Roles for chief executive, cashier and managers"],
    published: true,
    clientApproved: true,
    needsReview: "Client approved publication (17 December 2026).",
  });

  await upsertProject({
    slug: "natural-brains-academy",
    name: "Natural Brains Academy school management",
    summary: "School management apps for one proprietor's two basic schools (KG 1 to JHS 3): roles for directors, headteachers, bursars, teachers and parents, on Android and Windows.",
    clientName: "Natural Brains Academy",
    ownership: "CLIENT",
    industry: "Education",
    category: "EDTECH",
    status: "IN_DEVELOPMENT",
    technologies: ["Kotlin", "Jetpack Compose", "Firebase", "Cloud Firestore", "Windows desktop app"],
    features: [
      "Google sign-in with invitations and role-based access",
      "Two schools, terms, classes and subjects",
      "Offline-capable data on Android",
      "Planned: students and attendance, fees and receipts, report cards, fingerprint clock-in, timetables",
    ],
    published: true,
    clientApproved: true,
    needsReview: "Client approved publication (17 December 2026). Phase 1 is built; later phases are planned.",
  });

  // ---------------- Software products and releases ----------------
  const kasaProduct = await db.product.upsert({
    where: { slug: "kasa-screen-reader" },
    update: {},
    create: {
      slug: "kasa-screen-reader",
      name: "Kasa Screen Reader",
      summary: "A free, open-source screen reader for Windows 10 and 11, made in Ghana for blind and low-vision people at home and at work.",
      platform: "Windows 10 and 11 (64-bit)",
      githubRepo: "TechVisionGh/kasa-screen-reader",
      license: "MIT",
      stage: "Beta",
      sortOrder: 1,
      published: true,
      systemRequirements: "Windows 10 or 11, 64-bit. .NET Framework 4.8 (included with Windows 10 and 11) for Kasa Browser and the launcher. Optional downloads need extra space: natural reading voice about 86 MB, assistant voices about 122 MB, accurate speech recognition about 125 MB, vision pack about 140 MB, media tools about 150 MB.",
      installation: "1. Download the installer and run it.\n2. If Windows shows \"Windows protected your PC\", choose More info, then Run anyway. The installer is not code-signed yet.\n3. Press Ctrl+Alt+K to start Kasa.\n4. The Kasa key is CapsLock or Insert. Kasa+U installs updates when Kasa announces one; your settings are kept.",
      knownIssues: "Not yet available: braille, magnifier, screen curtain and camera document reading. The installer is not code-signed, so Windows SmartScreen may warn before it runs.",
      signatureInfo: "Not code-signed yet. Optional packs downloaded by Kasa are checked against fixed fingerprints before use.",
      supportUrl: "https://github.com/TechVisionGh/kasa-screen-reader/issues",
      docsUrl: "https://github.com/TechVisionGh/kasa-screen-reader/blob/main/docs/USER_GUIDE_AND_KEYMAP.md",
      body:
        "## What works today\n\n- Speech with Windows voices (SAPI5 and OneCore), Eloquence (your own licensed copy) and offline natural voices\n- Ghanaian names and places in the pronunciation dictionary\n- Focus reading in Windows, File Explorer, Office, Chrome, Edge and apps built on web views\n- Browse mode for web pages with quick navigation keys such as H, K, B, E and F\n- WhatsApp Desktop: new and sent messages, typing and recording status, voice notes, media and the chat inbox\n- PowerShell, Command Prompt and Windows Terminal output\n- Typing echo, speech history, web alerts and live regions\n- OCR (Kasa+O) and optional image descriptions, on your computer or with your own cloud key\n\n## Privacy\n\nNothing you type or read is sent anywhere unless you turn on cloud AI for a specific app. Password fields are never read, sent or logged.",
      seoTitle: "Download Kasa Screen Reader for Windows (free, open source)",
      seoDescription: "Download Kasa, a free open-source screen reader for Windows 10 and 11 from Tech Vision GH. Release notes, requirements and installation help.",
    },
  });

  const cmaProduct = await db.product.upsert({
    where: { slug: "chat-media-access" },
    update: {},
    create: {
      slug: "chat-media-access",
      name: "Chat Media Access",
      summary: "An NVDA add-on for WhatsApp message announcements, voice-note details and on-demand media descriptions.",
      platform: "NVDA add-on for Windows",
      githubRepo: "TechVisionGh/tech_addon",
      license: "GPL-2.0-or-later",
      stage: "Stable",
      sortOrder: 2,
      published: true,
      systemRequirements: "NVDA 2026.3.2 (the first stable release targets this version). WhatsApp Desktop, or WhatsApp Web in Chrome or Edge. Optional image descriptions need Ollama with the Gemma 3 model installed separately.",
      installation: "1. Download the .nvda-addon file.\n2. Open it while NVDA is running and confirm the installation.\n3. Restart NVDA.\n4. Press NVDA+F8 in WhatsApp for the command menu, or NVDA+F6 to hear the newest message.",
      knownIssues: "Background conversations are available only while WhatsApp Desktop keeps exposing them. Animated media descriptions cover the visible frame only.",
      signatureInfo: "Add-on files are published on GitHub Releases. Check the release page for file details.",
      supportUrl: "https://github.com/TechVisionGh/tech_addon/issues",
      docsUrl: "https://github.com/TechVisionGh/tech_addon/blob/main/addon/doc/en/readme.html",
      body:
        "## Privacy\n\nAnnouncements read accessibility information already exposed on your computer. Recent announcements are held in memory only. The optional vision feature sends the selected crop to Ollama on the same computer. The add-on bundles no model, collects no telemetry and sends no chat content to an external service.",
      seoTitle: "Download Chat Media Access: WhatsApp add-on for NVDA",
      seoDescription: "Chat Media Access makes WhatsApp Desktop and Web accessible with NVDA. Download the add-on, read release notes and installation steps.",
    },
  });

  await db.product.upsert({
    where: { slug: "kasa-assistant" },
    update: {},
    create: {
      slug: "kasa-assistant",
      name: "Kasa Assistant",
      summary: "The voice assistant inside Kasa Screen Reader: open apps, folders, websites and files by name, dictate text and run Kasa commands by speaking.",
      platform: "Included with Kasa Screen Reader",
      stage: "Beta",
      sortOrder: 3,
      published: true,
      systemRequirements: "Kasa Screen Reader. Optional: natural assistant voices (about 122 MB) and the accurate offline recognizer (about 125 MB).",
      installation: "Kasa Assistant is included with Kasa Screen Reader. Turn on natural voices and the accurate recognizer in Kasa settings (Kasa+Ctrl+S).",
      body:
        "## What you can say\n\n- **Open things by name**: \"open Music\", \"open WhatsApp\", \"go to YouTube\", \"open my budget file\". When several items match, Kasa asks which one you meant. It never starts program files it finds on disk.\n- **Type for you**: \"type hello comma how are you question mark\" types into the focused text box with spoken punctuation. It never types into password fields.\n- **Run Kasa commands**: read from here, read the selection, describe this picture, read a document, read my notifications, what did I copy, start recording and restart speech.\n- Say **\"what can you do\"** to hear the full list.\n\n## Natural phrasing, with safeguards\n\n\"Hey Kasa, what's the time now please\" works like \"what time is it\", and small recognition slips are forgiven. Requests that add words like delete, send or pay are never matched to a different command, and commands that act need a close match.\n\n## Listening and voices\n\nWith the optional accurate recognizer, Kasa Assistant understands requests and dictation using Moonshine, which runs on your computer. Natural voices include Bella, Sarah, Nicole, Sky, Emma and Isabella, plus four male voices.",
      seoTitle: "Kasa Assistant: voice control for blind Windows users",
      seoDescription: "Kasa Assistant lets blind and low-vision people open apps, dictate text and control Kasa Screen Reader by voice, with offline speech recognition.",
    },
  });

  await db.product.upsert({
    where: { slug: "kasa-browser" },
    update: {},
    create: {
      slug: "kasa-browser",
      name: "Kasa Browser",
      summary: "The accessibility-focused browser in the Kasa family, including saving YouTube videos and converting audio with optional media tools.",
      platform: "Windows 10 and 11, included with Kasa Screen Reader",
      stage: "Beta",
      sortOrder: 4,
      published: false,
      systemRequirements: ".NET Framework 4.8 (included with Windows 10 and 11). Optional media tools (yt-dlp, Deno and FFmpeg, about 150 MB) for saving and converting media.",
      body: "",
      seoTitle: "Kasa Browser: an accessible browser for screen reader users",
      seoDescription: "Kasa Browser is the accessibility-focused web browser in the Kasa family from Tech Vision GH.",
    },
  });

  await db.product.upsert({
    where: { slug: "natural-brains-academy-windows" },
    update: {},
    create: {
      slug: "natural-brains-academy-windows",
      name: "Natural Brains Academy for Windows",
      summary: "Windows app for Natural Brains Academy staff (client software).",
      platform: "Windows",
      githubRepo: "TechVisionGh/natural-brains-app",
      stage: "Client release",
      sortOrder: 9,
      published: false,
      body: "",
    },
  });

  const releases: Prisma.ReleaseCreateManyInput[] = [
    { productId: kasaProduct.id, version: "0.55.16", title: "Kasa Screen Reader 0.55.16", channel: "STABLE", publishedAt: new Date("2026-12-17T18:55:49Z"), pageUrl: "https://github.com/TechVisionGh/kasa-screen-reader/releases/tag/v0.55.16", source: "github", approved: true },
    { productId: cmaProduct.id, version: "1.0.1", title: "Chat Media Access 1.0.1", channel: "STABLE", publishedAt: new Date("2026-12-17T19:02:38Z"), pageUrl: "https://github.com/TechVisionGh/tech_addon/releases/tag/v1.0.1", source: "github", approved: true,
      notes: "Prevents recent WhatsApp messages from being reannounced when you scroll, filters duplicate accessibility rows, and keeps announcements that are waiting for a typing pause when focus moves within the same browser chat. Stops background monitoring of an old Desktop chat when the focused conversation cannot be verified." },
    { productId: cmaProduct.id, version: "1.0.0", title: "Chat Media Access 1.0.0", channel: "STABLE", publishedAt: new Date("2026-12-06T05:59:24Z"), pageUrl: "https://github.com/TechVisionGh/tech_addon/releases/tag/v1.0.0", source: "github", approved: true,
      notes: "First stable release with Tech Vision GH branding: message and chat-activity announcements, latest-message reading, a keyboard command menu, voice-note details, accessible transcript reading and on-demand media descriptions." },
  ];
  await db.release.createMany({ data: releases, skipDuplicates: true });

  // ---------------- Services ----------------
  const services: { slug: string; name: string; summary: string; audience: string; deliverables: string[] }[] = [
    { slug: "corporate-website-development", name: "Corporate website development", summary: "Fast, accessible company websites that explain what you do and turn visitors into enquiries.", audience: "Companies, NGOs, churches, schools and professionals who need a credible website they can update themselves.", deliverables: ["Content structure and page copy guidance", "Responsive design in your brand", "Content management so you can edit pages", "Contact and enquiry forms with spam protection", "Search engine setup: titles, sitemap, structured data", "WCAG 2.2 AA accessibility checks"] },
    { slug: "ecommerce-development", name: "E-commerce development", summary: "Online shops with Mobile Money and card payments, stock, delivery and order tracking.", audience: "Retailers, wholesalers and brands selling in Ghana and abroad.", deliverables: ["Product catalogue and inventory", "MTN MoMo, Telecel Cash, AT Money and card payments", "Order management and tracking", "Delivery zones and fees", "Customer accounts", "Sales reports"] },
    { slug: "android-app-development", name: "Android application development", summary: "Native Android apps in Kotlin that work on low-cost phones and patchy connections.", audience: "Businesses and schools whose customers or staff work mainly on phones.", deliverables: ["Native Kotlin app with Jetpack Compose", "Offline use where it matters", "Sign-in and roles", "Play Store or direct APK distribution", "TalkBack accessibility testing", "Signed release builds"] },
    { slug: "desktop-software-development", name: "Desktop software development", summary: "Windows applications for offices, tills and specialist tasks, including accessible software.", audience: "Organisations that need software running on office computers.", deliverables: ["Windows application and installer", "Automatic updates", "Keyboard and screen reader support", "Local or cloud data storage", "User guide"] },
    { slug: "custom-software-development", name: "Custom software development", summary: "Software built around how your organisation actually works, not the other way round.", audience: "Organisations with processes that off-the-shelf tools do not fit.", deliverables: ["Requirements and workflow mapping", "Web, Android or desktop application", "Roles and permissions", "Reports and exports", "Documentation and training"] },
    { slug: "business-management-systems", name: "Business management systems", summary: "Sales, stock, staff and payment records in one system, with the reports owners need.", audience: "Shops, farms, distributors and service businesses.", deliverables: ["Point of sale and Mobile Money", "Inventory and suppliers", "Staff accounts and shift records", "Daily and monthly reports", "Audit trail of changes"] },
    { slug: "school-management-software", name: "School management software", summary: "Student records, attendance, fees and report cards for basic and secondary schools.", audience: "School proprietors, heads, bursars and teachers.", deliverables: ["Student and staff records", "Attendance", "Fees, receipts and arrears", "Assessment and report cards", "Roles for directors, heads, bursars, teachers and parents", "Android and desktop access"] },
    { slug: "digital-marketplace-development", name: "Digital marketplace development", summary: "Multi-vendor platforms connecting sellers, buyers and service providers, as we built for Netwave Store.", audience: "Entrepreneurs and associations creating a marketplace.", deliverables: ["Seller onboarding and verification", "Storefronts", "Payments and payouts", "Buyer protection and disputes", "Search and categories", "Admin moderation tools"] },
    { slug: "accessibility-engineering", name: "Accessibility engineering", summary: "Software designed and tested by a founder who uses a screen reader every day.", audience: "Product teams and organisations who must serve disabled customers and staff.", deliverables: ["Accessible component design", "Keyboard and focus management", "Screen reader testing with NVDA, JAWS, Narrator, TalkBack and VoiceOver", "Accessibility statement", "Team guidance"] },
    { slug: "assistive-technology-development", name: "Assistive technology development", summary: "Add-ons, scripts and tools that make specific software usable for blind and low-vision people.", audience: "Organisations, employers and individuals blocked by inaccessible software.", deliverables: ["NVDA add-ons", "Screen reader scripts and keyboard workflows", "OCR and document reading tools", "Installation and user guides"] },
    { slug: "website-accessibility-remediation", name: "Website accessibility remediation", summary: "An audit of your existing website against WCAG 2.2 AA, followed by the fixes.", audience: "Organisations with websites that disabled people cannot fully use.", deliverables: ["Manual audit with screen readers and keyboard", "Prioritised issue report", "Code fixes or developer guidance", "Re-test and accessibility statement"] },
    { slug: "business-process-automation", name: "Business process automation", summary: "Automate repetitive work such as order fulfilment, notifications and reporting.", audience: "Businesses spending staff time on manual, repeatable tasks.", deliverables: ["Process review", "Automated workflows", "Notifications by SMS, email or WhatsApp where available", "Monitoring and error alerts"] },
    { slug: "api-development-and-integration", name: "API development and integration", summary: "Connect your systems to each other and to partners through secure APIs.", audience: "Businesses whose systems need to share data.", deliverables: ["REST API design and documentation", "Authentication and rate limits", "Integration with third-party services", "Tests and monitoring"] },
    { slug: "payment-gateway-integration", name: "Payment gateway integration", summary: "Accept Mobile Money and cards safely in your website or app.", audience: "Businesses taking payments online in Ghana and abroad.", deliverables: ["Paystack, Stripe or Mobile Money integration", "Payment confirmation by webhook", "Refund handling", "Reconciliation reports"] },
    { slug: "technical-seo", name: "Technical SEO", summary: "Make your website easy for search engines and AI search tools to understand, without tricks.", audience: "Businesses that want to be found by people searching in Ghana and beyond.", deliverables: ["Crawl and index audit", "Titles, descriptions and canonical URLs", "Structured data", "Sitemaps and redirects", "Search Console and Bing Webmaster setup"] },
    { slug: "website-performance-optimisation", name: "Website performance optimisation", summary: "Faster pages for people on mobile data and modest phones.", audience: "Sites that load slowly or score poorly on Core Web Vitals.", deliverables: ["Real-user and lab measurements", "Image, font and script optimisation", "Caching and server tuning", "Before-and-after report"] },
    { slug: "software-maintenance", name: "Software maintenance", summary: "Keep your website or app secure, updated and working after launch.", audience: "Owners of existing websites and apps, including ones we did not build.", deliverables: ["Security and dependency updates", "Backups and restore tests", "Bug fixes", "Uptime monitoring", "Monthly report"] },
    { slug: "digital-technology-training", name: "Digital technology training", summary: "Practical training in computers, screen readers, web design and digital business.", audience: "Individuals, staff teams, schools and blind and low-vision learners.", deliverables: ["Training plan for your level", "Live or recorded sessions", "Accessible materials", "Practice tasks and follow-up"] },
    { slug: "technology-consultation", name: "Technology consultation", summary: "Independent advice before you spend money on software.", audience: "Founders, managers and organisations planning a digital project.", deliverables: ["Needs assessment", "Options and costs", "Build-or-buy advice", "Written recommendation"] },
  ];
  for (const [i, s] of services.entries()) {
    await upsertService({
      ...s,
      process: PROCESS,
      sortOrder: i,
      published: true,
      paymentOptions: "Projects can be paid in one payment or in instalments tied to milestones, agreed in writing before work starts.",
      seoTitle: `${s.name} in Ghana | Tech Vision GH`,
      seoDescription: `${s.summary} Tech Vision GH Digital Solution, Accra.`.slice(0, 300),
    });
  }

  // ---------------- Research and learning ----------------
  await upsertArticle({
    slug: "whatsapp-accessibility-with-nvda",
    title: "Keeping WhatsApp usable with a screen reader",
    excerpt: "What we learned building Chat Media Access as WhatsApp Desktop and Web changed underneath screen reader users.",
    type: "RESEARCH",
    category: "Screen reader performance",
    researchStage: "PRODUCTION",
    status: "PUBLISHED",
    publishAt: new Date("2026-12-06"),
    body:
      "WhatsApp is how many people in Ghana run their work, family and community life. When WhatsApp Desktop changed its interface, screen reader users lost reliable ways to hear new messages and know what media had been shared.\n\n## What we built\n\nChat Media Access is an NVDA add-on that announces messages and chat activity, reads voice-note details and transcripts that WhatsApp exposes, and describes images on request using a model that runs on the same computer.\n\n## What we found\n\n- WhatsApp exposes different accessibility data on Desktop and Web, and between releases.\n- Scrolling can make recent messages look new, causing repeated announcements. Version 1.0.1 stops this.\n- Background chats can be monitored only while WhatsApp keeps exposing them, so the add-on checks the focused conversation before monitoring.\n\n## Status\n\nProduction-ready: version 1.0.1 is a stable release.",
  });
  await upsertArticle({
    slug: "voice-controlled-computing-kasa-assistant",
    title: "Voice-controlled computing for blind users",
    excerpt: "Kasa Assistant lets people open apps, dictate text and run screen reader commands by voice, with safeguards against acting on misheard requests.",
    type: "RESEARCH",
    category: "Voice-controlled computing",
    researchStage: "PROTOTYPE",
    status: "PUBLISHED",
    publishAt: new Date("2026-12-17"),
    body:
      "Kasa Assistant is in beta inside Kasa Screen Reader. It opens folders, apps, websites and files by name, types into the focused field with spoken punctuation, and runs Kasa's own commands.\n\n## Design choices\n\n- Speech recognition can run offline with Moonshine, so requests need not leave the computer.\n- Natural phrasing is accepted, but requests containing words like delete, send or pay are never matched to a different command.\n- Commands that act need a close match, and the assistant never types into password fields.\n\n## Status\n\nPrototype in public beta. Feedback from testers shapes the next releases.",
  });
  await upsertArticle({
    slug: "command-line-accessibility",
    title: "Accessible terminals and programming environments",
    excerpt: "Kasa reads PowerShell, Command Prompt and Windows Terminal output so blind developers can work at the command line.",
    type: "RESEARCH",
    category: "Accessible programming environments",
    researchStage: "PROTOTYPE",
    status: "PUBLISHED",
    publishAt: new Date("2026-12-17"),
    body:
      "Software development is a strong career path for blind people, but terminals and code editors are often noisy or silent with screen readers.\n\nKasa Screen Reader already reads output in PowerShell, Command Prompt and Windows Terminal. Our research continues into reading long output efficiently and making build and test results easy to review by ear.\n\n## Status\n\nPrototype, available in the Kasa beta.",
  });
  await upsertArticle({
    slug: "handwriting-and-document-recognition",
    title: "Printed and handwritten document recognition on the computer",
    excerpt: "Kasa's optional vision pack reads printed pages and handwriting locally, without sending documents to the cloud.",
    type: "RESEARCH",
    category: "Intelligent document processing",
    researchStage: "PROTOTYPE",
    status: "PUBLISHED",
    publishAt: new Date("2026-12-17"),
    body:
      "Letters, forms and notes on paper are still a daily barrier. Kasa's Document Reader (Kasa+Shift+P) reads photos and PDFs, and an optional vision pack of about 140 MB adds camera page capture and handwriting reading. Everything is processed on the person's own computer.\n\n## Status\n\nPrototype. Camera document reading is not yet generally available.",
  });

  const draftTopics: [string, string, string][] = [
    ["workplace-software-accessibility", "Workplace software accessibility", "Workplace software accessibility"],
    ["accessible-database-software", "Accessible database software", "Accessible database software"],
    ["accessible-music-production", "Accessible music production software", "Accessible music production software"],
    ["accessible-digital-commerce", "Accessible digital commerce", "Accessible digital commerce"],
    ["inclusive-education-technology", "Inclusive education technology", "Inclusive education technology"],
  ];
  for (const [slug, title, category] of draftTopics) {
    await upsertArticle({
      slug, title, category, type: "RESEARCH", researchStage: "PLANNED", status: "DRAFT",
      excerpt: `Research area: ${title.toLowerCase()}.`,
      body: "Draft created during migration. Describe the research question, current stage and any findings before publishing.",
    });
  }

  const courseDrafts: [string, string][] = [
    ["virtualdj-training", "VirtualDJ training"],
    ["jaws-screen-reader-training", "JAWS screen reader training"],
    ["web-design-course", "Web design"],
    ["computer-literacy", "Computer literacy"],
    ["keyboard-and-music-lessons", "Keyboard and music education"],
    ["digital-entrepreneurship", "Digital entrepreneurship"],
  ];
  for (const [slug, title] of courseDrafts) {
    await upsertArticle({
      slug, title, type: "COURSE", category: "Courses", status: "DRAFT",
      excerpt: `${title} course.`,
      body: "Draft created during migration. The original course page on techvissiongh.com could not be reached during the audit. Add the course outline, lessons, price (if any), videos with captions and transcripts before publishing.",
    });
  }
  await upsertArticle({
    slug: "tech-in-health-how-innovation-is-transforming-humanity",
    title: "Tech in Health: How Innovation is Transforming Humanity",
    type: "ARTICLE", category: "Technology", status: "DRAFT",
    excerpt: "Article from the previous Tech Vision GH blog.",
    body: "Draft created during migration. The original article could not be retrieved because techvissiongh.com was not responding. Paste the article text here and publish.",
  });

  // ---------------- Redirects from the old site ----------------
  await db.redirect.createMany({
    data: [
      { fromPath: "/blog/tech-in-health-how-innovation-is-transforming-huma", toPath: "/learn" },
      { fromPath: "/blog", toPath: "/learn" },
      { fromPath: "/portfolio", toPath: "/projects" },
      { fromPath: "/courses", toPath: "/learn" },
    ],
    skipDuplicates: true,
  });

  await db.setting.create({ data: { key: "seed:v1", value: { at: new Date().toISOString() } } });
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
