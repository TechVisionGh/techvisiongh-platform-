/**
 * Phase 2 content (18 December 2026). Every fact here was checked on the live product,
 * its official app page, GitHub or the NVDA Add-on Store on that date. See docs/phase2/PHASE2_REPORT.md.
 * Updates only fill or correct fields; they do not delete anything.
 */
import type { PrismaClient } from "@prisma/client";

const shot = (file: string, alt: string, caption: string) => ({ src: `/screens/${file}.webp`, alt, caption });

const STORE_SHOT = shot(
  "netwave-store-home",
  "Netwave Store home page: a navy banner reading Buy from real shops you can talk to, with product photos from shops in Sunyani and Accra and their prices in cedis.",
  "Netwave Store home page, captured 18 December 2026 from netwavestore.com.",
);
const SOLUTION_SHOT = shot(
  "netwave-solution-home",
  "Netwave Solution home page on a dark teal background: Buy data at the lowest prices in Ghana, with a wallet panel for MTN, Telecel and AirtelTigo.",
  "Netwave Solution home page, captured 18 December 2026. The wallet amount shown is part of the page design, not a customer account.",
);
const GIG_SHOT = shot(
  "netwave-gig-connect-home",
  "Netwave Gig Connect home page: Find the right musician. Book your next gig, with buttons to hire a musician or find a gig and a search by instrument, location and category.",
  "Netwave Gig Connect home page, captured 18 December 2026 from gig.netwavesolution.net.",
);
const GODROPS_SHOT = shot(
  "go-drops-home",
  "Go Drops Logistics storefront: Shop Globally. We Deliver to Your Destination, with buttons to browse the catalogue, calculate shipping and track a parcel.",
  "Go Drops Logistics storefront on its preview address, captured 18 December 2026, before the catalogue was filled.",
);

export async function seedV2(db: PrismaClient) {
  // ---------- Ecosystem businesses: real logos, screenshots, app pages ----------
  await db.business.updateMany({
    where: { slug: "netwave-store" },
    data: {
      logoUrl: "/brand/netwave-store-icon.png",
      logoAlt: "Netwave Store logo",
      gallery: [STORE_SHOT],
      directory: "commerce",
      appUrl: "https://netwavestore.com/app/",
      appSummary: "Android app 5.0.165 (6.9 MB, Android 9 or newer), downloaded from the store's own app page. On iPhone and computers it installs from the browser.",
      supportUrl: "https://netwavestore.com/contact",
    },
  });
  await db.business.updateMany({
    where: { slug: "netwave-solution" },
    data: { logoUrl: "/brand/netwave-solution-icon.png", logoAlt: "Netwave Solution logo", gallery: [SOLUTION_SHOT], directory: "telecom" },
  });
  await db.business.updateMany({
    where: { slug: "netwave-gig-connect" },
    data: {
      logoUrl: "/brand/gig-connect-logo.png",
      logoAlt: "Netwave Gig Connect logo",
      gallery: [GIG_SHOT],
      directory: "entertainment",
      appUrl: "https://gig.netwavesolution.net/app",
      appSummary: "Android app 2.2.0 (5.9 MB, Android 9 or newer, released 12 December 2026), signed with a published SHA-256 fingerprint.",
      supportUrl: "mailto:connectsupport@netwavesolution.net",
    },
  });
  await db.business.updateMany({ where: { slug: "kasa" }, data: { directory: "accessible" } });

  // ---------- Projects ----------
  await db.project.updateMany({
    where: { slug: "netwave-store" },
    data: {
      coverImage: STORE_SHOT.src, coverAlt: STORE_SHOT.alt, gallery: [STORE_SHOT], directory: "commerce",
      relatedServices: ["digital-marketplace-development", "ecommerce-development", "payment-gateway-integration"],
      requirements: "- Independent shops need a storefront without building their own website.\n- Buyers need to pay with the methods they already use: Mobile Money, cards, or cash on delivery.\n- Buyers need reasons to trust sellers they have never met.",
      decisions: "- **Seller verification** is shown on every listing, so trust is visible where the decision is made.\n- **Pay on delivery** is offered per shop, rather than forced on every seller.\n- **Native Android app** for speed and TalkBack support, with the website installable as an app on iPhone and computers.",
    },
  });
  await db.project.updateMany({
    where: { slug: "netwave-solution" },
    data: { coverImage: SOLUTION_SHOT.src, coverAlt: SOLUTION_SHOT.alt, gallery: [SOLUTION_SHOT], directory: "telecom", relatedServices: ["business-process-automation", "payment-gateway-integration"] },
  });
  await db.project.updateMany({
    where: { slug: "netwave-gig-connect" },
    data: {
      coverImage: GIG_SHOT.src, coverAlt: GIG_SHOT.alt, gallery: [GIG_SHOT], directory: "entertainment",
      relatedServices: ["digital-marketplace-development", "android-app-development"],
      decisions: "- **Payment is held** until the organiser confirms the musician attended, then released.\n- **Video first**: musicians add a performance video before looking for gigs, so organisers can judge talent before booking.\n- **Five languages** in the Android app (English, French, Spanish, Portuguese and Arabic), with prices kept in cedis.",
      accessibility: "The Android app offers light, dark and high-contrast colours, larger or bold text, bigger buttons and an option to turn off moving effects, and follows the phone's own text size and TalkBack settings.",
    },
  });
  await db.project.updateMany({
    where: { slug: "go-drops-logistics" },
    data: {
      coverImage: GODROPS_SHOT.src, coverAlt: GODROPS_SHOT.alt, gallery: [GODROPS_SHOT], directory: "logistics",
      relatedServices: ["ecommerce-development", "payment-gateway-integration", "custom-software-development"],
      problem: "Customers buying goods from China need to know the full cost, including shipping and likely import charges, before they pay, and to follow their parcel from the warehouse to their door.",
      requirements: "- A product catalogue with prices in the customer's own currency.\n- Shipping costs calculated before payment.\n- Import-charge estimates that are clearly labelled as estimates.\n- \"Shop for me\" requests for products not in the catalogue.\n- Parcel forwarding with a personal China warehouse address.\n- Parcel tracking.",
      decisions: "- **Nothing commercial is pre-filled.** The business enters its own verified shipping and customs rates; where none exist, customers see a manual-assessment notice instead of a guess.\n- **One deployable application** (Next.js with PostgreSQL), with the API under the same address, to keep hosting simple.\n- **Automated tests** cover the core flows (81 tests in the project at the time of writing).",
      status: "IN_DEVELOPMENT",
    },
  });
  await db.project.updateMany({ where: { slug: "prime-farms" }, data: { directory: "operations", relatedServices: ["business-management-systems", "android-app-development"] } });
  await db.project.updateMany({ where: { slug: "natural-brains-academy" }, data: { directory: "education", relatedServices: ["school-management-software", "android-app-development"] } });
  await db.project.updateMany({ where: { slug: "kasa-screen-reader" }, data: { directory: "accessible", relatedServices: ["assistive-technology-development", "accessibility-engineering"] } });
  await db.project.updateMany({ where: { slug: "chat-media-access" }, data: { directory: "accessible", relatedServices: ["assistive-technology-development", "accessibility-engineering"] } });

  // ---------- Software products ----------
  await db.product.updateMany({
    where: { slug: "kasa-screen-reader" },
    data: {
      directory: "accessible",
      autoPublish: true,
      distribution: "standalone",
      installation:
        "1. Download the installer from this page.\n2. Check the file before you run it: in PowerShell, run `Get-FileHash` followed by the file's path, and compare the result with the SHA-256 checksum shown here. Only continue if they match.\n3. Run the installer. Because it is not code-signed yet, Windows SmartScreen may show a warning. This is expected for unsigned software; the checksum is how you confirm the file is the one we published. If the checksum does not match, do not run it, and tell us.\n4. Press Ctrl+Alt+K to start Kasa. The Kasa key is CapsLock or Insert.\n5. When Kasa announces an update, press Kasa+U to install it. Your settings are kept.",
      signatureInfo:
        "**Not code-signed yet.** The installer does not carry an Authenticode signature, so Windows cannot confirm the publisher. Each release lists a SHA-256 checksum published by GitHub for the file. Optional packs that Kasa downloads later are checked against fixed fingerprints before use. Code signing will be added when a certificate is in place.",
    },
  });
  await db.product.updateMany({
    where: { slug: "chat-media-access" },
    data: {
      directory: "accessible",
      autoPublish: true,
      storeListingUrl: "https://addonstore.nvaccess.org/?channel=stable&language=en&addonId=chatMediaAccess",
      storeListingLabel: "NVDA Add-on Store (official listing, stable channel)",
      installation:
        "**From NVDA (recommended):** open the NVDA menu, then Tools, then Add-on Store. Search for Chat Media Access, choose Install, then restart NVDA. The store may offer an earlier version than this page while a new release is being reviewed.\n\n**From this page:**\n1. Download the .nvda-addon file.\n2. Compare its SHA-256 checksum with the one shown here.\n3. Open it while NVDA is running and confirm the installation.\n4. Restart NVDA.\n\nIn WhatsApp, press NVDA+F8 for the command menu, or NVDA+F6 to hear the newest message.",
    },
  });
  await db.product.updateMany({ where: { slug: "kasa-assistant" }, data: { directory: "accessible", distribution: "included", includedIn: "kasa-screen-reader" } });
  await db.product.updateMany({ where: { slug: "kasa-browser" }, data: { directory: "accessible", distribution: "included", includedIn: "kasa-screen-reader" } });

  // ---------- Release files verified on GitHub on 18 December 2026 (sizes are filled in by the next sync) ----------
  const kasaP = await db.product.findUnique({ where: { slug: "kasa-screen-reader" } });
  if (kasaP) {
    await db.release.upsert({
      where: { productId_version: { productId: kasaP.id, version: "0.55.17" } },
      update: {},
      create: {
        productId: kasaP.id, version: "0.55.17", title: "Kasa Screen Reader 0.55.17", channel: "STABLE",
        publishedAt: new Date("2026-12-17T22:43:29Z"), notes: "Re-reads web pages that were still loading.",
        pageUrl: "https://github.com/TechVisionGh/kasa-screen-reader/releases/tag/v0.55.17",
        assetUrl: "https://github.com/TechVisionGh/kasa-screen-reader/releases/download/v0.55.17/KasaSetup-0.55.17-x64.exe",
        assetName: "KasaSetup-0.55.17-x64.exe", sha256: "3e0c75a6365c101299d148ce9238035efd5760a7cbaee7ee728aed876869b005",
        osSupport: "Windows 10 and 11, 64-bit", source: "github", approved: true,
      },
    });
  }
  const cmaP = await db.product.findUnique({ where: { slug: "chat-media-access" } });
  if (cmaP) {
    await db.release.updateMany({
      where: { productId: cmaP.id, version: "1.0.1" },
      data: {
        assetUrl: "https://github.com/TechVisionGh/tech_addon/releases/download/v1.0.1/ChatMediaAccess-1.0.1.nvda-addon",
        assetName: "ChatMediaAccess-1.0.1.nvda-addon", sha256: "9482273cbdc75f9ca1bf56ea8d4832b79cd2772e4342fd91c9ebd94888a2edc5",
        osSupport: "Windows with NVDA",
      },
    });
  }

  // ---------- Learning centre: documentation drawn from the products' own guides ----------
  const guide = async (slug: string, title: string, category: string, excerpt: string, body: string) => {
    await db.article.upsert({
      where: { slug },
      update: {},
      create: { slug, title, category, excerpt, body, type: "GUIDE", status: "PUBLISHED", publishAt: new Date("2026-12-18"), author: "Tech Vision GH" },
    });
  };
  await guide(
    "getting-started-with-kasa-screen-reader",
    "Getting started with Kasa Screen Reader",
    "Kasa Screen Reader tutorials",
    "Install Kasa, learn the Kasa key, read web pages in browse mode and keep Kasa up to date.",
    "Kasa is a free screen reader for Windows 10 and 11. This guide covers your first ten minutes.\n\n## Install and start\n\n1. Download the installer from the [Kasa download page](/downloads/kasa-screen-reader) and check its SHA-256 checksum.\n2. Run the installer.\n3. Press **Ctrl+Alt+K** to start Kasa.\n\n## The Kasa key\n\nMost Kasa commands use the **Kasa key**, which is **CapsLock** or **Insert**. In this guide, Kasa+O means: hold CapsLock or Insert and press O.\n\n## Reading web pages\n\nOn a web page Kasa uses **browse mode**. Use quick navigation keys: **H** for headings, **K** for links, **B** for buttons, **E** for edit fields and **F** for form fields. Form fields only take your typing when you press **Enter** on them.\n\n## Useful commands\n\n- **Kasa+O**: read the screen with OCR.\n- **Kasa+Shift+P**: Document Reader for photos and PDFs.\n- **Kasa+Ctrl+S**: Kasa settings, including voices.\n- **Kasa+Ctrl+L**: give your own name to an unlabelled button.\n- **Kasa+U**: install an update when Kasa announces one.\n\n## Full key list\n\nThe complete list is in the [Kasa user guide and keymap](https://github.com/TechVisionGh/kasa-screen-reader/blob/main/docs/USER_GUIDE_AND_KEYMAP.md).",
  );
  await guide(
    "chat-media-access-commands",
    "Chat Media Access: setup and commands",
    "Screen reader training",
    "Use WhatsApp with NVDA: install Chat Media Access, hear new messages and get media descriptions.",
    "Chat Media Access is an NVDA add-on that makes WhatsApp Desktop and WhatsApp Web easier to use.\n\n## Install\n\nIn NVDA, open **Tools**, then **Add-on Store**, search for **Chat Media Access** and choose **Install**. You can also download it from the [Chat Media Access download page](/downloads/chat-media-access).\n\n## Commands\n\n- **NVDA+F6**: read the newest message in the open conversation.\n- **NVDA+F8**: open the command menu for detection, activity announcements, history, voice transcripts and media descriptions.\n\n## Voice notes\n\nChat Media Access announces who sent a voice note and how long it is. If WhatsApp provides a transcript, the transcript command reads it.\n\n## Image descriptions\n\nOptional descriptions run on your own computer using Ollama with the Gemma 3 model, which you install separately. Nothing from your chats is sent to an outside service.",
  );
}
