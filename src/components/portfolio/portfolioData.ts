export type HakiKind = "observation" | "conqueror" | "armament";
/**
 * 0 = Base (Calm Default, pleasant ~860ms smooth scroll)
 * 2 = Gear 2 (Jet Turbo, blazing ~170ms scroll + steam jets)
 * 3 = Gear 3 (Bone Balloon, inflated copy + balloon hover blow-up)
 * 4 = Gear 4 (Boundman, obsidian + crimson-red Haki flame armor + coiled spring recoil)
 * 5 = Gear 5 (Sun God Nika, replaces standalone Drums toggle — whole-site Drums bounce!)
 */
export type GearLevel = 0 | 2 | 3 | 4 | 5;

export type ProjectCategory = "Full-Stack" | "AI & Vision" | "Web3 & Security" | "Mobile";
export type ProjectOwnership = "Author" | "Lead" | "Contributor";
export type CertificateType = "Learning Cert" | "Hackathon Cert" | "Recognition";

export interface MockupProject {
  id: string;
  title: string;
  epithet: string;
  arcTag: string;
  bounty: string;
  kind: "sunny" | "logpose" | "poneglyph" | "grandline";
  hakiType: HakiKind;
  crewRole: "captain" | "swordsman" | "navigator" | "shipwright";
  category: ProjectCategory;
  ownership: ProjectOwnership;
  isEmperorTier: boolean;
  repoUrl?: string;
  liveUrl?: string;
  futureInsight: string;
  perfMetric: string;
  bundleSpec: string;
  securityProof: string;
  codeSnippet: string;
  summary: string;
  architecture: string;
  stack: string[];
  spanClass: string;
  tone: "primary" | "quiet";
}

export interface MockupEvent {
  id: string;
  title: string;
  eventType: "Hackathon" | "Tech Conference" | "Dev Jam" | "Workshop";
  date: string;
  location: string;
  placement: string;
  bounty: string;
  kind: "sunny" | "logpose" | "poneglyph" | "grandline";
  isFeaturedWin: boolean;
  summary: string;
  takeaway: string;
  stack: string[];
  evidenceImage?: string;
  evidenceCaption?: string;
}

export interface MockupCertificate {
  id: string;
  title: string;
  issuer: string;
  year: string;
  credentialId: string;
  bounty: string;
  rank: string;
  certType: CertificateType;
  kind: "sunny" | "logpose" | "poneglyph" | "grandline";
  note: string;
  verifiedSkills: string[];
}

export interface MockupPlannedTodo {
  id: string;
  title: string;
  category: "Certification" | "Project" | "Activity";
  targetWindow: string;
  status: "In Progress" | "Up Next" | "Queued";
  progressPct: number;
  note: string;
  initialVotes: number;
  stampText: string;
}

export interface MockupGearSpec {
  level: GearLevel;
  code: string;
  shortCode: string;
  shortTip: string;
  name: string;
  callout: string;
  tagline: string;
  domain: string;
  behaviorDesc: string;
  accentHex: string;
  stats: { label: string; value: string }[];
  skills: { name: string; metric: string; note: string }[];
}

export interface BountyEra {
  id: string;
  arc: string;
  year: string;
  bounty: string;
  role: string;
  callout: string;
  milestone: string;
  unlocked: string[];
}

export interface CrewMatcherRole {
  id: "captain" | "swordsman" | "navigator" | "shipwright";
  character: string;
  title: string;
  callout: string;
  color: string;
  focus: string;
  skills: string[];
}

/**
 * Authentic One Piece manga/anime callouts (zero random Japanese katakana!)
 * Used with Dela Gothic One (`font-sfx`) and Straw Hat Gold / Crimson palette.
 */
export const ONE_PIECE_CALLOUTS = {
  gomu: "GOMU GOMU NO!",
  santoryu: "SANTORYU!!",
  shishishi: "SHI SHI SHI!",
  suuuuper: "SUUUUPER!!",
  zehahaha: "ZEHAHAHA!!",
  coupDeBurst: "COUP DE BURST!",
  yohohoho: "YOHOHOHO!",
  bigNews: "BIG NEWS!!",
  gearSecond: "GEAR SECOND!",
  honeFuusen: "HONE FUUSEN!",
  boundman: "BOUNDMAN!!",
  kongGun: "KONG GUN!!",
  nika: "SUN GOD NIKA!",
  drums: "DOOM DUT DA DA!",
  koka: "BUSOSHOKU KOKA!",
  shambles: "ROOM · SHAMBLES!",
  mugiwara: "MUGIWARA!!",
  purupuru: "PURU PURU PURU!",
} as const;

export const MOCKUP_NOW_STATUS = {
  building: "Gear 5 Interactive Portfolio V5",
  location: "Manila · UTC+8",
  availability: "Open for Full-Stack & Frontend Roles",
  listening: "Overtaken (Drums Remix)",
  email: "reynard.john.rabanal@gmail.com",
  phone: "+63 918 351 8937",
  github: "https://github.com/Reynard-sys",
  linkedin: "https://www.linkedin.com/in/reynard-john-rabanal/",
};

export const BOUNTY_ERAS: BountyEra[] = [
  {
    id: "east-blue",
    arc: "East Blue · PUP Year 1",
    year: "2023",
    bounty: "฿ 30,000,000-",
    role: "BSIT President's Lister",
    callout: "GOMU GOMU NO!",
    milestone: "Entered PUP Sta. Mesa BSIT, maintaining a 1.18 GWA across DSA, OS, and DBMS foundations.",
    unlocked: ["Java", "MySQL", "DSA"],
  },
  {
    id: "enies-lobby",
    arc: "Enies Lobby · Systems",
    year: "2025",
    bounty: "฿ 300,000,000-",
    role: "Full-Stack & Desktop Builder",
    callout: "GEAR SECOND!",
    milestone: "Shipped PUP Library (Java/JDBC), Laravel CRM, CV webcam prototypes, and joined GDG PUP.",
    unlocked: ["Next.js", "Laravel", "OpenCV"],
  },
  {
    id: "wano",
    arc: "Wano · AI & Web3",
    year: "2026 H1",
    bounty: "฿ 1,500,000,000-",
    role: "Hackathon Lead & GDG PUP Dev",
    callout: "SANTORYU!!",
    milestone: "Led Aniverse Nexus (Polkadot) & AccessPulse (SparkFest), shipped PUP-iFinder, Kublian, and GDG PUP Nexus.",
    unlocked: ["Gemini AI", "Flutter", "Solidity"],
  },
  {
    id: "yonko",
    arc: "New World · Production",
    year: "2026 H2",
    bounty: "฿ 3,000,000,000-",
    role: "Full-Stack & AI Product Engineer",
    callout: "SHI SHI SHI!",
    milestone: "Scaled SnappyStrip (368 organic clicks week 1), DeskAtlas zero-hold bookings, GlassFit 3D/CV, and ISC2 CC.",
    unlocked: ["Supabase RLS", "Cloudflare R2", "ISC2 CC"],
  },
];

export const CREW_MATCHER_ROLES: CrewMatcherRole[] = [
  {
    id: "captain",
    character: "Luffy · Captain",
    title: "Full-Stack Product & UI",
    callout: "GOMU GOMU NO!",
    color: "#DC2626",
    focus: "End-to-end Next.js & TypeScript web products shipped for real users and live events.",
    skills: ["Next.js", "TypeScript", "Tailwind CSS", "TanStack Query"],
  },
  {
    id: "swordsman",
    character: "Zoro · Swordsman",
    title: "AI, Vision & Security",
    callout: "SANTORYU!!",
    color: "#15803D",
    focus: "Structured Gemini PDF/evidence pipelines, OpenCV/YOLOv8 computer vision, and defensive security labs.",
    skills: ["Gemini API", "FastAPI", "OpenCV / YOLOv8", "ISC2 CC"],
  },
  {
    id: "navigator",
    character: "Nami · Navigator",
    title: "Data, Auth & Zero-Hold Backends",
    callout: "COUP DE BURST!",
    color: "#D97706",
    focus: "Relational modeling, PostgreSQL exclusion locks, Supabase RLS, MySQL procedures, and Prisma APIs.",
    skills: ["PostgreSQL", "Supabase RLS", "MySQL", "Cloudflare R2"],
  },
  {
    id: "shipwright",
    character: "Franky · Shipwright",
    title: "Mobile & Web3 Systems",
    callout: "SUUUUPER!!",
    color: "#0284C7",
    focus: "Cross-platform Flutter civic/health MVPs and wallet-connected Polkadot EVM & Stellar dApps.",
    skills: ["Flutter / Dart", "Solidity", "Polkadot / Stellar", "Firebase"],
  },
];

export const MOCKUP_PROJECTS: MockupProject[] = [
  {
    id: "snappystrip",
    title: "SnappyStrip Photobooth",
    epithet: "Production Browser Photobooth",
    arcTag: "2026 · Production",
    bounty: "฿ 1,500,000,000",
    kind: "sunny",
    hakiType: "conqueror",
    crewRole: "captain",
    category: "Full-Stack",
    ownership: "Author",
    isEmperorTier: true,
    repoUrl: "https://github.com/Reynard-sys/photobooth",
    liveUrl: "https://snappystrip.app",
    futureInsight: "368/468 Search CTR wk 1 · Live Event Collab Strips",
    perfMetric: "368/468 Search Clicks (Wk 1)",
    bundleSpec: "Next.js + Supabase RLS + R2",
    securityProof: "Supabase Auth + PostgreSQL RLS · Presigned temp R2 media · Sanitized SMTP delivery",
    codeSnippet: "POST /api/strips -> Cloudflare R2 + QR/Email Dispatch",
    summary:
      "Attracted 368 organic clicks from 468 Google impressions in week 1 and powered live org events by engineering a Next.js, Supabase RLS, and Cloudflare R2 browser photobooth.",
    architecture:
      "Problem: Event booths required hardware or app installs. Action: Built mobile capture, 4R collab strips, QR/email delivery, technical SEO, and auto-expiring R2 storage. Result: Adopted at Founders Live Manila & AWS Successors Bootcamp.",
    stack: ["Next.js", "TypeScript", "Supabase", "Cloudflare R2"],
    spanClass: "lg:col-span-7",
    tone: "primary",
  },
  {
    id: "deskatlas",
    title: "DeskAtlas",
    epithet: "Zero-Inventory-Hold Coworking OS",
    arcTag: "2026 · Enterprise",
    bounty: "฿ 1,350,000,000",
    kind: "logpose",
    hakiType: "armament",
    crewRole: "navigator",
    category: "Full-Stack",
    ownership: "Contributor",
    isEmperorTier: true,
    repoUrl: "https://github.com/deskatlas/Desk-Atlas",
    futureInsight: "36/36 Vitest Passed · Zero Double-Bookings",
    perfMetric: "36/36 Vitest · Zero Holds",
    bundleSpec: "Next.js 16 + Postgres btree_gist",
    securityProof: "Atomic SQL Security Definer allocation · btree_gist temporal locks · Opaque QR gates",
    codeSnippet: "EXCLUDE USING gist (physical_workspace_id WITH =, tstzrange(...) WITH &&)",
    summary:
      "Eliminated coworking seat lockouts with 36/36 passing tests by architecting a zero-hold Next.js + PostgreSQL btree_gist reservation engine with 3-candidate fallback and QR access.",
    architecture:
      "Problem: Manual GCash/Maya checks lock unpaid desks for hours. Action: Built Konva 2D maps, 1 primary + 2 backup slot allocation, and atomic Postgres exclusion locks. Result: Zero double-bookings and higher seat utilization.",
    stack: ["Next.js 16", "TypeScript", "PostgreSQL", "Supabase"],
    spanClass: "lg:col-span-5",
    tone: "quiet",
  },
  {
    id: "aniverse-nexus",
    title: "Aniverse Nexus",
    epithet: "Web3 Trading Card Game dApp",
    arcTag: "2026 · Polkadot & Stellar",
    bounty: "฿ 1,280,000,000",
    kind: "grandline",
    hakiType: "conqueror",
    crewRole: "shipwright",
    category: "Web3 & Security",
    ownership: "Lead",
    isEmperorTier: true,
    repoUrl: "https://github.com/Reynard-sys/AniverseNexus",
    liveUrl: "https://polkadot-hackathon-umber.vercel.app",
    futureInsight: "48-Card Catalog · 12-Card Decks · Bot Battle Engine",
    perfMetric: "48 Cards · Playable Combat",
    bundleSpec: "Solidity/Polkadot EVM + Stellar",
    securityProof: "OpenZeppelin contracts · Signed Freighter/MetaMask auth · Server-verified tx settlement",
    codeSnippet: "npx hardhat run scripts/deploy-and-seed.ts --network westendAssetHub",
    summary:
      "Delivered a playable 48-card Web3 TCG dApp across Polkadot EVM and Stellar by leading smart contract gacha mechanics, 12-card deck validation, and a turn-based bot battle engine.",
    architecture:
      "Problem: Web3 card demos rarely go past minting. Action: Led team delivery across Solidity/OpenZeppelin contracts, Stellar Freighter marketplace settlement, Prisma inventory, and combat rules. Result: Cohesive, demo-ready pack-to-battle loop.",
    stack: ["Next.js", "Solidity", "Polkadot EVM", "Stellar / Prisma"],
    spanClass: "lg:col-span-5",
    tone: "quiet",
  },
  {
    id: "glassfit",
    title: "GlassFit",
    epithet: "3D & Computer Vision Space Configurator",
    arcTag: "2026 · AI & 3D",
    bounty: "฿ 1,180,000,000",
    kind: "poneglyph",
    hakiType: "observation",
    crewRole: "swordsman",
    category: "AI & Vision",
    ownership: "Contributor",
    isEmperorTier: true,
    repoUrl: "https://github.com/gabiuz/GlassFit",
    liveUrl: "https://glassfit-delta.vercel.app/",
    futureInsight: "R3F 3D Overlays · Parametric BOM Pricing · YOLOv8",
    perfMetric: "3D R3F + YOLOv8 Pipeline",
    bundleSpec: "Next.js 16 + FastAPI + R3F",
    securityProof: "Validated image uploads · Secure booking link actions · Explicit mock-segmentation guards",
    codeSnippet: "POST /analyze -> OpenCV lighting + YOLOv8 alpha mask + R3F export",
    summary:
      "Enabled realistic in-browser 3D glass & window quotes by building parametric jalousie/grille geometry, per-piece BOM pricing, booking flows, and FastAPI + YOLOv8 compositing.",
    architecture:
      "Problem: Buyers struggled to visualize custom aluminum/glass fixtures in real rooms. Action: Built R3F parametric cutouts, booking workflows, and an OpenCV/YOLOv8 room-analysis MVP. Result: End-to-end visual quote-to-booking platform.",
    stack: ["Next.js", "Three.js / R3F", "FastAPI", "OpenCV / YOLOv8"],
    spanClass: "lg:col-span-7",
    tone: "primary",
  },
  {
    id: "pup-ifinder",
    title: "PUP-iFinder",
    epithet: "AI Campus COR & Section Matcher",
    arcTag: "2026 · Campus AI",
    bounty: "฿ 980,000,000",
    kind: "poneglyph",
    hakiType: "observation",
    crewRole: "swordsman",
    category: "AI & Vision",
    ownership: "Lead",
    isEmperorTier: true,
    repoUrl: "https://github.com/Reynard-sys/PUP-iFinder",
    futureInsight: "Strict JSON Gemini PDF Parsing · MySQL Upsert RPC",
    perfMetric: "Automated COR-to-Section Sync",
    bundleSpec: "Next.js 15 + Gemini + MySQL",
    securityProof: "Student-number verification before DB writes · Duplicate-safe stored procedures",
    codeSnippet: "CALL upsert_cor_schedule(student_no, section_code, subject_json);",
    summary:
      "Eliminated manual class-link hunting for PUP irregular students by leading the ERD and engineering a Gemini PDF extraction pipeline backed by validated MySQL stored procedures.",
    architecture:
      "Problem: Irregular students had inconsistent COR PDFs and fragmented section links. Action: Engineered strict-JSON Gemini extraction, relational ERD, and identity-validated MySQL upserts. Result: Instant course, faculty, and class-group matching.",
    stack: ["Next.js 15", "Gemini API", "MySQL", "pdfjs-dist"],
    spanClass: "lg:col-span-7",
    tone: "primary",
  },
  {
    id: "gdg-pup-platform",
    title: "GDG PUP Platform (Nexus)",
    epithet: "Official Campus Developer Monorepo",
    arcTag: "2026 · Community",
    bounty: "฿ 940,000,000",
    kind: "sunny",
    hakiType: "conqueror",
    crewRole: "captain",
    category: "Full-Stack",
    ownership: "Contributor",
    isEmperorTier: true,
    repoUrl: "https://github.com/gdg-pup-webdev/gdg-pup-platform",
    futureInsight: "Nexus AI Web · Products Subroutes · Figma-Faithful UI",
    perfMetric: "Production Org Monorepo",
    bundleSpec: "Next.js + Tailwind + TanStack Query",
    securityProof: "Contract-first Turborepo · Typed API layers · Peer-reviewed PRs (#474–#788)",
    codeSnippet: "git log --author=Reynard -> community showcase, products & Nexus UI",
    summary:
      "Shipped responsive community showcases, products subroutes, custom 404, and themed Nexus AI frontend modules for GDG on Campus PUP across a contract-first Turborepo.",
    architecture:
      "Problem: GDG PUP needed cohesive, Figma-accurate event & Nexus web experiences. Action: Built reusable Next.js/TypeScript UI modules with Tailwind and TanStack Query. Result: Production campus launch & GDG PUP Nexus Frontend Dev recognition.",
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "TanStack Query"],
    spanClass: "lg:col-span-5",
    tone: "quiet",
  },
  {
    id: "accesspulse",
    title: "AccessPulse",
    epithet: "Civic Accessibility Intelligence MVP",
    arcTag: "SparkFest 2026",
    bounty: "฿ 860,000,000",
    kind: "logpose",
    hakiType: "observation",
    crewRole: "shipwright",
    category: "Mobile",
    ownership: "Lead",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/accesspulse",
    futureInsight: "Public + LGU + Inspector Flows · Human-in-the-Loop AI",
    perfMetric: "3 Role Flows · Flutter + Gemini",
    bundleSpec: "Flutter + Gemini + Supabase",
    securityProof: "Human-in-the-loop institutional review · Demo-safe map & list fallback",
    codeSnippet: "flutter analyze && flutter test && flutter build web",
    summary:
      "Led 4-member Team Mainit pa ang Kanin at SparkFest 2026 to model living civic accessibility by shipping a Flutter + Gemini MVP uniting Public, LGU, and Inspector flows.",
    architecture:
      "Situation: PWD entrance barriers go unverified after static audits. Action: Built photo/slope evidence intake structured by Gemini for LGU and inspector triage. Result: Actionable civic-tech prototype delivered on stage at PUP Manila.",
    stack: ["Flutter", "Dart", "Gemini API", "Supabase"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "kublian",
    title: "Kublian",
    epithet: "Anonymous Mental Health Support App",
    arcTag: "InnOlympics 2026",
    bounty: "฿ 820,000,000",
    kind: "poneglyph",
    hakiType: "armament",
    crewRole: "shipwright",
    category: "Mobile",
    ownership: "Contributor",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/kublian",
    futureInsight: "Tiered Anonymity · Zero-Footprint Chat · AI Vetting",
    perfMetric: "4 Role Tiers · Ephemeral Chat",
    bundleSpec: "Flutter + Firebase + Gemini",
    securityProof: "Tiered anonymity protocol · Account data purge functions · Report/block & escalation guards",
    codeSnippet: "firebase deploy --only functions:purgeEphemeralSession",
    summary:
      "Reduced stigma in seeking mental health aid at InnOlympics 2026 by building a Flutter + Firebase refuge with tiered anonymity, zero-footprint chat, and Gemini volunteer routing.",
    architecture:
      "Challenge: Privacy fears deter youth from mental health support. Action: Engineered tag-based routing, AI volunteer screening, ephemeral Firestore sessions, and clinician escalation. Result: Safety-first prototype shipped by Team ResistHounds.",
    stack: ["Flutter", "Firebase", "Cloud Functions", "Gemini API"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "detection-gap",
    title: "Detection Gap Lab",
    epithet: "Interactive IDS Evasion Simulator",
    arcTag: "2026 · Cybersec Lab",
    bounty: "฿ 780,000,000",
    kind: "poneglyph",
    hakiType: "armament",
    crewRole: "swordsman",
    category: "Web3 & Security",
    ownership: "Author",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/detection-gap",
    liveUrl: "https://detection-gap.vercel.app",
    futureInsight: "4 Evasion Vectors · Safe Local-Only Synthetic Traffic",
    perfMetric: "4 IDS Scenarios · 100% Safe",
    bundleSpec: "Next.js 16 + TypeScript Pure Sim",
    securityProof: "Zero real packets or offensive payloads · Input validation against shell fragments",
    codeSnippet: "simulateGap({ vector: 'ttl-manipulation', defenseNormalized: true })",
    summary:
      "Made IDS vs. host-view divergence intuitive for security learners by building a safe, local-only Next.js simulator covering fragmentation, TTL manipulation, encoding, and splicing.",
    architecture:
      "Challenge: Network evasion concepts are abstract and risky to demo live. Action: Modeled pure-function synthetic packet pipelines comparing defense ON vs. OFF. Result: Deployed live interactive defensive lab with zero offensive risk.",
    stack: ["Next.js 16", "TypeScript", "Tailwind v4", "Cybersecurity"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "gymtrack",
    title: "GymTrack",
    epithet: "Gym Operations & QR Attendance Suite",
    arcTag: "2026 · Team Build",
    bounty: "฿ 740,000,000",
    kind: "grandline",
    hakiType: "armament",
    crewRole: "navigator",
    category: "Full-Stack",
    ownership: "Contributor",
    isEmperorTier: false,
    repoUrl: "https://github.com/gabiuz/GymTrack",
    futureInsight: "Owner/Admin/Member Portals · QR Check-In · Excel Export",
    perfMetric: "3 Portals + QR + ExcelJS",
    bundleSpec: "Next.js + Prisma + PostgreSQL",
    securityProof: "bcryptjs password hashing · jose JWT auth & logout flows · Zod request validation",
    codeSnippet: "prisma.attendance.create({ data: { memberId, recordedById } })",
    summary:
      "Streamlined gym operations by shipping owner/admin dashboards, member management, QR attendance integration, secure logout, and ExcelJS exports on Next.js and Prisma.",
    architecture:
      "Challenge: Small gyms tracked memberships and payments on scattered spreadsheets. Action: Connected Prisma/Postgres APIs to owner/staff/customer portals with Recharts analytics and Excel exports. Result: Unified role-based gym ops system.",
    stack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "contact-management",
    title: "Contact Management System",
    epithet: "Role-Based Sales & Client CRM",
    arcTag: "2026 · Laravel CRM",
    bounty: "฿ 680,000,000",
    kind: "logpose",
    hakiType: "armament",
    crewRole: "navigator",
    category: "Full-Stack",
    ownership: "Contributor",
    isEmperorTier: false,
    repoUrl: "https://github.com/gabiuz/Contact-Management-System",
    futureInsight: "Admin & Sales-Rep Dashboards · Live Search & Pagination",
    perfMetric: "Full Auth + Dual Dashboards",
    bundleSpec: "Laravel + PHP + Blade + MySQL",
    securityProof: "Role-scoped controllers · Authenticated CRUD routes · Clean server-side pagination",
    codeSnippet: "php artisan route:list -> admin.clients / sales-rep.contacts",
    summary:
      "Accelerated client pipeline tracking by building authentication, admin & sales-rep dashboards, full client/rep CRUD, live search, and pagination in Laravel.",
    architecture:
      "Challenge: Sales reps and admins needed separated contact management views. Action: Implemented auth/registration, dual dashboards, search filters, and clean Eloquent controllers. Result: Responsive multi-role CRM web application.",
    stack: ["Laravel", "PHP", "Blade", "MySQL"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "pup-library",
    title: "PUP Library System",
    epithet: "Java Desktop Library Platform",
    arcTag: "2025 · Academic",
    bounty: "฿ 620,000,000",
    kind: "poneglyph",
    hakiType: "armament",
    crewRole: "navigator",
    category: "Full-Stack",
    ownership: "Author",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/PUP-Library",
    futureInsight: "Student & Faculty Portals · Prepared JDBC Queries",
    perfMetric: "End-to-End Swing + JDBC",
    bundleSpec: "Java Swing + JDBC + MySQL",
    securityProof: "Prepared SQL statements · Role-separated student/faculty access flows",
    codeSnippet: "PreparedStatement ps = conn.prepareStatement('SELECT * FROM books WHERE isbn = ?');",
    summary:
      "Built a reliable desktop library system for PUP students and faculty by co-designing the ERD, independently authoring the Java Swing UI, and wiring JDBC/MySQL logic.",
    architecture:
      "Challenge: Needed an offline-friendly campus catalog and visit tracker. Action: Built modular Swing views and prepared-statement JDBC data access across catalog, visits, and notifications. Result: Stable relational desktop app.",
    stack: ["Java", "Java Swing", "JDBC", "MySQL"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "brainrot-cam",
    title: "Brainrot Cam",
    epithet: "Real-Time Gesture Reaction Engine",
    arcTag: "2025 · CV Experiment",
    bounty: "฿ 540,000,000",
    kind: "sunny",
    hakiType: "observation",
    crewRole: "swordsman",
    category: "AI & Vision",
    ownership: "Author",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/Brainrot_cam",
    futureInsight: "MediaPipe Gesture Recognizer · 0.5s Debounce Window",
    perfMetric: "Real-Time 30fps Webcam CV",
    bundleSpec: "Python + OpenCV + MediaPipe",
    securityProof: "100% local webcam inference · Zero cloud upload · Cooldown-throttled triggers",
    codeSnippet: "GestureRecognizer.create_from_options(BaseOptions('gesture_recognizer.task'))",
    summary:
      "Engineered a responsive hand-gesture reaction webcam app using OpenCV and MediaPipe Tasks with 0.5s observation debouncing and cooldown-controlled frame overlays.",
    architecture:
      "Challenge: Raw frame gesture classification flickers on noisy poses. Action: Added hold-duration gating, camera auto-probing, and aspect-fitted reaction overlays. Result: Smooth real-time gesture detection running fully offline.",
    stack: ["Python", "OpenCV", "MediaPipe", "NumPy"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "matcha-detector",
    title: "Matcha & Performative Detector",
    epithet: "HSV Color Vision + Web Edition",
    arcTag: "2025 · CV + Web",
    bounty: "฿ 520,000,000",
    kind: "sunny",
    hakiType: "observation",
    crewRole: "swordsman",
    category: "AI & Vision",
    ownership: "Author",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/Performative_or_not-",
    liveUrl: "https://performative-or-not.vercel.app",
    futureInsight: "Non-Blocking Multithreaded Alerts · Live Vercel Web App",
    perfMetric: "1280×720 HSV + Live Web App",
    bundleSpec: "OpenCV / Tkinter + Next.js",
    securityProof: "Local HSV frame processing · Non-blocking daemon threads prevent UI freeze",
    codeSnippet: "hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV) # match target palette",
    summary:
      "Built a multithreaded OpenCV HSV color-matching detector (matcha) that fires non-blocking audio/popup triggers, plus a deployed TypeScript web edition (Performative or Not).",
    architecture:
      "Challenge: Triggering audio and Tkinter popups blocked OpenCV's capture loop. Action: Offloaded alert/Spotify triggers to daemon threads and shipped a companion Next.js web version. Result: Zero frame freeze + shareable Vercel demo.",
    stack: ["Python", "OpenCV", "TypeScript", "Next.js"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
  {
    id: "safe-city",
    title: "Safe City",
    epithet: "Live Emergency Location Mobile App",
    arcTag: "2025 · SDG 11 & 16",
    bounty: "฿ 560,000,000",
    kind: "logpose",
    hakiType: "observation",
    crewRole: "shipwright",
    category: "Mobile",
    ownership: "Author",
    isEmperorTier: false,
    repoUrl: "https://github.com/Reynard-sys/Safe-City",
    futureInsight: "Live GPS Stream · Gemini Support Chat · Safety Actions",
    perfMetric: "Real-Time GPS + AI Assist",
    bundleSpec: "Flutter + Google Maps + Gemini",
    securityProof: "Runtime location permission checks · Service availability guards",
    codeSnippet: "location.onLocationChanged.listen((pos) => animateMapCamera(pos));",
    summary:
      "Prototyped a Flutter emergency live-sharing mobile app aligned with SDG 11 & 16 featuring real-time Google Maps tracking, Gemini support chat, and rapid safety actions.",
    architecture:
      "Challenge: Commuters in emergencies need fast location sharing and calm guidance. Action: Wired live GPS streams, animated map markers, fake-call/walk-with-me flows, and Gemini chat. Result: Mobile-first safety prototype in Flutter.",
    stack: ["Flutter", "Google Maps", "Gemini AI", "Dart"],
    spanClass: "lg:col-span-6",
    tone: "quiet",
  },
];

export const MOCKUP_EVENTS: MockupEvent[] = [
  {
    id: "event-sparkfest-2026",
    title: "SparkFest 2026 Hackathon",
    eventType: "Hackathon",
    date: "Jul 2026",
    location: "PUP Manila · Bulwagang Bonifacio",
    placement: "PROJECT LEAD · MAINIT PA ANG KANIN",
    bounty: "฿ 920,000,000",
    kind: "sunny",
    isFeaturedWin: true,
    summary:
      "Led a 4-person team at GDG on Campus PUP × DOST Pylon TBI's flagship hackathon to build AccessPulse, a Flutter + Gemini civic accessibility platform uniting Public, LGU, and Inspector flows.",
    takeaway:
      "STAR Result: Framed AI as structured evidence support—never replacing human institutional verification—to deliver a demo-ready civic-tech workflow.",
    stack: ["Flutter", "Gemini API", "Supabase", "Civic Tech"],
  },
  {
    id: "event-polkadot-2026",
    title: "Polkadot Ecosystem Hackathon",
    eventType: "Hackathon",
    date: "Mar 2026",
    location: "Polkadot Westend AssetHub EVM",
    placement: "LEAD BUILDER · ANIVERSE NEXUS",
    bounty: "฿ 880,000,000",
    kind: "grandline",
    isFeaturedWin: true,
    summary:
      "Directed end-to-end delivery of Aniverse Nexus, shipping Solidity/OpenZeppelin gacha contracts, a 48-card NFT catalog, 12-card deck rules, and a playable bot battle engine on Polkadot EVM.",
    takeaway:
      "STAR Result: Shipped a complete pack-to-battle consumer game loop deployed live on Vercel, later expanded with Stellar/Freighter marketplace settlement.",
    stack: ["Next.js", "Solidity", "Polkadot EVM", "Hardhat"],
  },
  {
    id: "event-innolympics-2026",
    title: "InnOlympics 2026 Hackathon",
    eventType: "Hackathon",
    date: "Apr 2026",
    location: "KMC EXXA Tower, Quezon City",
    placement: "BUILDER · TEAM RESISTHOUNDS",
    bounty: "฿ 760,000,000",
    kind: "poneglyph",
    isFeaturedWin: true,
    summary:
      "Competed in GDG on Campus PLM × Notion × KMC's 2-day hackathon ('To Let Filipinos Dream Without Compromise'), building Kublian—an anonymous mental health refuge with ephemeral chat and AI routing.",
    takeaway:
      "STAR Result: Engineered tiered anonymity, zero-footprint messaging, and professional escalation workflows for high-trust sensitive user journeys.",
    stack: ["Flutter", "Firebase", "Gemini API", "Privacy UX"],
  },
  {
    id: "event-gdg-pup-2026",
    title: "GDG on Campus PUP — Nexus & Study Jams",
    eventType: "Workshop",
    date: "Nov 2025 – Jul 2026",
    location: "PUP Sta. Mesa, Manila",
    placement: "FRONTEND DEV & DEPUTY CTO",
    bounty: "฿ 720,000,000",
    kind: "logpose",
    isFeaturedWin: false,
    summary:
      "Contributed frontend modules to the official GDG PUP platform and Nexus AI web system (Next.js, TypeScript, Tailwind, TanStack Query) while completing Gemini, Python, and UI/UX Study Jams.",
    takeaway:
      "CAR Result: Shipped Figma-faithful community showcases & product routes across production PRs and earned GDG PUP Nexus Frontend Developer recognition.",
    stack: ["Next.js", "TypeScript", "TanStack Query", "AI / ML Jams"],
  },
];

export const MOCKUP_CERTIFICATES: MockupCertificate[] = [
  {
    id: "cert-isc2-cc",
    title: "ISC2 Certified in Cybersecurity (CC)",
    issuer: "ISC2 · ANAB / ACE Accredited",
    year: "Sep 2026",
    credentialId: "9eab57c1-4220-4c49-99e8-71014ed3f706",
    bounty: "฿ 750,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "poneglyph",
    note: "Accredited cybersecurity certification validating security principles, incident response, access controls, and network defense (valid 3 years).",
    verifiedSkills: ["Security Principles", "Access Control", "Network Defense"],
  },
  {
    id: "cert-anthropic-ai",
    title: "AI Fluency: Framework & Foundations",
    issuer: "Anthropic · UCC · Ringling · HEA",
    year: "2026",
    credentialId: "zq45anw8pazp-1784628031",
    bounty: "฿ 620,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "sunny",
    note: "Completed Anthropic's structured AI Fluency curriculum covering effective AI collaboration, evaluation, and responsible real-world workflows.",
    verifiedSkills: ["AI Frameworks", "Evaluation", "Responsible AI"],
  },
  {
    id: "cert-openlearn-cyber",
    title: "Intro to Cyber Security (24 CPD)",
    issuer: "OpenLearn · The Open University",
    year: "Mar 2026",
    credentialId: "CYBER_B1",
    bounty: "฿ 540,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "grandline",
    note: "24-hour CPD-accredited cybersecurity course covering threat landscape, authentication, malware, cryptography, and risk management (100% & 87% quiz scores).",
    verifiedSkills: ["Cryptography", "Threat Analysis", "Risk Management"],
  },
  {
    id: "cert-sparkfest-2026",
    title: "SparkFest 2026 Hackathon",
    issuer: "GDG on Campus PUP × DOST Pylon TBI",
    year: "Jul 2026",
    credentialId: "SPARKFEST-2026-MAINIT",
    bounty: "฿ 680,000,000",
    rank: "HACKATHON CERT",
    certType: "Hackathon Cert",
    kind: "sunny",
    note: "Awarded to Team Mainit pa ang kanin at PUP Manila for building AccessPulse—a Flutter + Gemini civic accessibility intelligence prototype.",
    verifiedSkills: ["Flutter MVP", "Gemini AI", "Civic Tech"],
  },
  {
    id: "cert-innolympics-2026",
    title: "InnOlympics 2026 Hackathon",
    issuer: "GDG PLM × Notion × KMC × Manus",
    year: "Apr 2026",
    credentialId: "INNOLYMPICS-2026-RH",
    bounty: "฿ 640,000,000",
    rank: "HACKATHON CERT",
    certType: "Hackathon Cert",
    kind: "logpose",
    note: "Awarded to Team ResistHounds at KMC EXXA Tower, QC for building Kublian—a privacy-first anonymous mental health support platform.",
    verifiedSkills: ["Privacy UX", "Firebase", "Rapid Prototyping"],
  },
  {
    id: "cert-gdg-nexus",
    title: "Frontend Developer · GDG PUP Nexus",
    issuer: "GDG on Campus PUP",
    year: "May 2026",
    credentialId: "GDG-PUP-NEXUS-2026",
    bounty: "฿ 700,000,000",
    rank: "RECOGNITION",
    certType: "Recognition",
    kind: "grandline",
    note: "Certificate of Appreciation for technical contributions to the design, frontend architecture, and completion of the GDG PUP Nexus AI web system.",
    verifiedSkills: ["Next.js", "TypeScript", "Nexus AI UI"],
  },
  {
    id: "cert-gemini-jam",
    title: "Gemini Qwik Start · Study Jam",
    issuer: "GDG on Campus PUP (Data & ML)",
    year: "Dec 2025",
    credentialId: "GDG-JAM-GEMINI-2025",
    bounty: "฿ 460,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "poneglyph",
    note: "Hands-on study jam focused on practical Google Gemini API integration, prompting, and building applied student AI tools.",
    verifiedSkills: ["Gemini API", "Structured AI", "Data & ML"],
  },
  {
    id: "cert-design-jam",
    title: "UI/UX Design Jam · GDG PUP",
    issuer: "GDG on Campus PUP (UI/UX Team)",
    year: "Dec 2025",
    credentialId: "GDG-JAM-UIUX-2025",
    bounty: "฿ 420,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "logpose",
    note: "Completed 'Santa Doesn't Know U Like I Do: A Design Jam' covering user-centered interface flows, visual hierarchy, and interactive prototyping.",
    verifiedSkills: ["UI/UX Design", "Prototyping", "Visual Hierarchy"],
  },
  {
    id: "cert-python-jam",
    title: "Hiss! All About Python Fundamentals",
    issuer: "GDG on Campus PUP (Data & ML)",
    year: "Nov 2025",
    credentialId: "GDG-JAM-PYTHON-2025",
    bounty: "฿ 400,000,000",
    rank: "LEARNING CERT",
    certType: "Learning Cert",
    kind: "sunny",
    note: "Completed Data & ML Team's Python Fundamentals study jam reinforcing scripting, data handling, and backend/CV tooling foundations.",
    verifiedSkills: ["Python", "Data Handling", "Automation"],
  },
];

export const MOCKUP_PLANNED_TODOS: MockupPlannedTodo[] = [
  {
    id: "todo-cks",
    title: "AWS Developer Associate + Terraform",
    category: "Certification",
    targetWindow: "Q2 2026",
    status: "In Progress",
    progressPct: 72,
    note: "Finishing Infrastructure-as-Code labs and automated multi-region failover drills.",
    initialVotes: 18,
    stampText: "72% READY",
  },
  {
    id: "todo-webgl-sea",
    title: "3D Thousand Sunny WebGL Playground",
    category: "Project",
    targetWindow: "Q2 2026",
    status: "In Progress",
    progressPct: 55,
    note: "Interactive mini-ocean shader where visitors sail a cel-shaded ship between portfolio islands.",
    initialVotes: 34,
    stampText: "BUILDING",
  },
  {
    id: "todo-oss-pack",
    title: "Publish Open-Source React Sakuga Hooks",
    category: "Project",
    targetWindow: "Q3 2026",
    status: "Up Next",
    progressPct: 30,
    note: "Package the Gear 5 spring scroll, Haki X-Ray lens, and comic impact hooks into a tiny npm library.",
    initialVotes: 27,
    stampText: "UP NEXT",
  },
  {
    id: "todo-hack-host",
    title: "Host a 24h Anime-UI Creative Jam",
    category: "Activity",
    targetWindow: "Q3 2026",
    status: "Up Next",
    progressPct: 20,
    note: "Organize a weekend design-engineering jam with local builders focused on playful, accessible web craft.",
    initialVotes: 22,
    stampText: "PLANNED",
  },
  {
    id: "todo-rust-wasm",
    title: "Rust + WebAssembly Physics Engine Study",
    category: "Certification",
    targetWindow: "Q4 2026",
    status: "Queued",
    progressPct: 10,
    note: "Porting custom 2D spring & particle simulations to WASM for ultra-smooth 120Hz displays.",
    initialVotes: 15,
    stampText: "QUEUED",
  },
  {
    id: "todo-tech-talk",
    title: "Record Interactive CSS & Motion Video Series",
    category: "Activity",
    targetWindow: "Q4 2026",
    status: "Queued",
    progressPct: 15,
    note: "Short Josh-Comeau-style visual explainers breaking down cubic-bezier physics and cel-shading on the web.",
    initialVotes: 29,
    stampText: "QUEUED",
  },
];

export const MOCKUP_GEARS: MockupGearSpec[] = [
  {
    level: 0,
    code: "BASE",
    shortCode: "BASE",
    shortTip: "Base Plain",
    name: "Plain Mode · Calm Baseline",
    callout: "MUGIWARA!!",
    tagline: "Most normal, restrained baseline — clean motion with zero excessive animations.",
    domain: "Plain & Focused",
    behaviorDesc:
      "Most plain mode: zero scroll skew or speedlines, subtle hover lifts, and crisp ~340ms ease-out Voyage Map scrolling.",
    accentHex: "#475569",
    stats: [
      { label: "Scroll Speed", value: "Snappy" },
      { label: "Motion", value: "Plain" },
      { label: "Mode", value: "Baseline" },
    ],
    skills: [
      { name: "Clean Hierarchy", metric: "17.2:1 AA", note: "Zero idle clutter so your work reads effortlessly" },
      { name: "Semantic Tokens", metric: "4px Grid", note: "Instant Gear 5 Dawn ↔ Blackbeard Eclipse parity" },
      { name: "Keyboard Ready", metric: "WCAG AA", note: "Full focus management & accessible navigation" },
    ],
  },
  {
    level: 2,
    code: "GEAR 2",
    shortCode: "G2",
    shortTip: "Super Speed",
    name: "Jet Velocity · Instant Soru",
    callout: "GEAR SECOND!",
    tagline: "0ms instant Voyage Map teleportation, Soru speed-warp lines & glowing pink steam hover aura!",
    domain: "Speed & Frontend Performance",
    behaviorDesc:
      "Instant 0ms Voyage Map Soru warp with full-screen speed streaks, plus stationary light-pink glow & flowing steam around hovered containers!",
    accentHex: "#E11D48",
    stats: [
      { label: "Map Warp", value: "0ms Instant" },
      { label: "Hover Aura", value: "Pink Steam" },
      { label: "Steam FX", value: "ACTIVE" },
    ],
    skills: [
      { name: "Next.js & TypeScript", metric: "368/468 CTR", note: "Technical SEO, Core Web Vitals & responsive React 19 UIs" },
      { name: "Tailwind & TanStack", metric: "GDG PUP", note: "Production component architecture & Figma-accurate builds" },
      { name: "Flutter Mobile", metric: "Cross-Platform", note: "Civic-tech & privacy-first mobile prototypes shipped fast" },
    ],
  },
  {
    level: 3,
    code: "GEAR 3",
    shortCode: "G3",
    shortTip: "Giant Inflate",
    name: "Giant · Bone Balloon Mode",
    callout: "HONE FUUSEN!",
    tagline: "Inflates typography & blows up hovered cards/buttons like a giant rubber balloon!",
    domain: "Scale & Backend Architecture",
    behaviorDesc:
      "Enlarges key copy, thickens manga borders, AND inflates hovered cards, pills & posters like Luffy's Bone Balloon!",
    accentHex: "#D97706",
    stats: [
      { label: "Hover Scale", value: "Balloon+" },
      { label: "Zero Holds", value: "btree_gist" },
      { label: "Scale Mode", value: "GIGANT" },
    ],
    skills: [
      { name: "Supabase & PostgreSQL", metric: "RLS + ACID", note: "Zero-hold exclusion locks, Prisma ORM & atomic RPCs" },
      { name: "Cloudflare R2 & AWS", metric: "Temp Media", note: "Presigned object storage, cron cleanup & edge deploys" },
      { name: "MySQL, FastAPI & Java", metric: "Multi-Stack", note: "Stored procedures, REST APIs, Laravel & JDBC systems" },
    ],
  },
  {
    level: 4,
    code: "GEAR 4",
    shortCode: "G4",
    shortTip: "Spring Bounce",
    name: "Boundman · Crimson Haki Armor",
    callout: "BOUNDMAN!!",
    tagline: "Obsidian + fiery crimson-red Haki flame trim with coiled Kong Gun spring recoil!",
    domain: "Security & AI Systems",
    behaviorDesc:
      "Coats frames in authentic red-and-black Gear 4 Haki armor, cocks hovered cards like coiled springs, and unleashes heavy Kong Gun press recoil!",
    accentHex: "#B91C1C",
    stats: [
      { label: "Armor Trim", value: "Red + Ink" },
      { label: "Cert Grade", value: "ISC2 CC" },
      { label: "AI Stack", value: "Gemini+CV" },
    ],
    skills: [
      { name: "ISC2 CC & Defense Labs", metric: "Accredited", note: "IDS evasion simulation, RLS policies & auth hardening" },
      { name: "Gemini Structured AI", metric: "Strict JSON", note: "PDF COR extraction, evidence structuring & safe routing" },
      { name: "OpenCV & YOLOv8", metric: "Real-Time CV", note: "Room segmentation, lighting estimation & MediaPipe tracking" },
    ],
  },
  {
    level: 5,
    code: "GEAR 5",
    shortCode: "G5",
    shortTip: "Drums of Liberation",
    name: "Sun God Nika · Drums of Liberation",
    callout: "SHI SHI SHI!",
    tagline: "Replaces the Drums toggle — awakens whole-site DOOM·DUT·DA·DA rhythm & Toon-Force!",
    domain: "Web3, 3D & Creative Builds",
    behaviorDesc:
      "Awakens the Drums of Liberation across the entire site: every card, heading, poster & button dances in staggered rhythm (+ optional beat audio)!",
    accentHex: "#6D28D9",
    stats: [
      { label: "Drums", value: "ACTIVE!!" },
      { label: "Physics", value: "Toon Force" },
      { label: "Web3 + 3D", value: "ACTIVE" },
    ],
    skills: [
      { name: "Solidity, Polkadot & Stellar", metric: "On-Chain", note: "Gacha NFT contracts, Freighter auth & game loops" },
      { name: "Three.js & R3F", metric: "Parametric 3D", note: "Interactive 3D room overlays, cutouts & BOM quotes" },
      { name: "Sakuga Canvas VFX", metric: "60fps Craft", note: "Playful micro-interactions, springs & Web Audio beats" },
    ],
  },
];

export const PLAYABLE_GEARS = MOCKUP_GEARS.filter((g) => g.level !== 0);

/* =========================================================
   V6 DATA: DATED SEA CHART ACTIVITIES (Luma + Google Calendar)
   Example: Island 1 = Day 1, Island 2 = Day 3 -> Today = Day 2 (AT SEA!)
   ========================================================= */
export type CalendarSource = "luma" | "google";

export interface SeaChartDatedEvent {
  id: string;
  dayNumber: number; // Relative voyage day (1, 3, 6, 10, 15) for crystal-clear Day 2 = At Sea interpolation
  dateLabel: string;
  timeLabel: string;
  title: string;
  islandName: string;
  source: CalendarSource;
  location: string;
  rsvpStatus: "Attended" | "Going · RSVP'd" | "Host" | "Confirmed";
  summary: string;
  coords: string;
  tags: string[];
  xPercent: number; // Horizontal winding position along vertical sea route (22–78)
  // Past / Attended view: Captain's Insights & Key Takeaways
  highlightStat: string;
  personalInsight: string;
  keyTakeaways: string[];
  // Future / Upcoming view: Fuller Event Information & Agenda
  organizer: string;
  format: string;
  eventOverview: string;
  agenda: string[];
}

export const SEA_CHART_DEFAULT_TODAY_DAY = 2; // Day 2 -> Thousand Sunny sits on open sea between Day 1 & Day 3!

export const SEA_CHART_DATED_EVENTS: SeaChartDatedEvent[] = [
  {
    id: "sea-ev-1",
    dayNumber: 1,
    dateLabel: "Dec 1 · Day 1",
    timeLabel: "6:30 PM – 9:00 PM",
    title: "Manila Frontend & Motion Builders Meetup",
    islandName: "Water 7 Dock",
    source: "luma",
    location: "BGC Tech Loft, Taguig",
    rsvpStatus: "Attended",
    summary:
      "Evening lightning demos on CSS spring physics, Tailwind v4 tokens, and interactive portfolio craft with local engineers.",
    coords: "14°33'N · 121°03'E",
    tags: ["Luma RSVP", "In-Person", "Frontend"],
    xPercent: 28,
    highlightStat: "45+ Manila engineers · 6 live demos",
    personalInsight:
      "The biggest reaction in the room wasn't from heavy 3D WebGL—it was from tiny, 200ms tactile micro-interactions and zero-jank compositor transforms that made plain buttons feel alive.",
    keyTakeaways: [
      "Stick strictly to transform and opacity on high-frequency interactions—even a single animated box-shadow or layout shift shows up immediately on 120Hz phones.",
      "Semantic CSS variables paired with Tailwind v4 @theme tokens cut dark/light theme maintenance in half compared to scattering dark: overrides everywhere.",
      "Testing motion at 0.25x speed in Chrome DevTools exposes awkward easing curves instantly before shipping to real users.",
    ],
    organizer: "Manila Creative Frontend Guild",
    format: "In-Person · Lightning Demos & Networking",
    eventOverview:
      "An intimate evening meetup bringing together design engineers and frontend builders across Metro Manila for 10-minute code walkthroughs and live UI teardowns.",
    agenda: [
      "6:30 PM · Check-in, coffee & open showcase laptops",
      "7:15 PM · Lightning talks: CSS spring curves, Tailwind v4 tokens & SVG craft",
      "8:20 PM · Live portfolio & micro-interaction critique circle",
    ],
  },
  {
    id: "sea-ev-2",
    dayNumber: 3,
    dateLabel: "Dec 3 · Day 3",
    timeLabel: "8:00 PM – 9:30 PM",
    title: "Next.js App Router & Sakuga VFX Live Lab",
    islandName: "Egghead Lab",
    source: "google",
    location: "Google Meet · Live Stream",
    rsvpStatus: "Host",
    summary:
      "Hands-on coding session wiring Canvas 2D impact bursts, reduced-motion fallbacks, and dual-theme palettes.",
    coords: "15°08'N · 121°42'E",
    tags: ["Google Cal", "Workshop", "Host"],
    xPercent: 72,
    highlightStat: "90-min live build · Open-source starter repo",
    personalInsight:
      "Teaching Canvas 2D particle choreography live proved how approachable custom motion becomes once you separate physics timing from React re-renders using refs and rAF.",
    keyTakeaways: [
      "Drive continuous canvas loops with refs instead of React state so 60–120fps animations never trigger tree reconciliations.",
      "Always pair playful motion with a clean prefers-reduced-motion fallback from line one—not as a late afterthought.",
      "Sharing a minimal 1-file starter repo keeps live workshop attendees coding along instead of debugging config files.",
    ],
    organizer: "Grand Line Dev · Hosted Session",
    format: "Online Workshop · Interactive Live Coding",
    eventOverview:
      "A hands-on engineering lab where we build a reusable Canvas 2D impact-burst overlay and hook it into a Next.js App Router layout without hurting Core Web Vitals.",
    agenda: [
      "8:00 PM · Architecture overview: fixed overlay canvas + zero-CLS triggers",
      "8:25 PM · Live coding squash-and-stretch springs & dual-theme color tokens",
      "9:05 PM · Accessibility check (prefers-reduced-motion) & open Q&A",
    ],
  },
  {
    id: "sea-ev-3",
    dayNumber: 6,
    dateLabel: "Dec 6 · Day 6",
    timeLabel: "9:00 AM – 7:00 PM",
    title: "Grand Line Creative AI Mini-Hackathon",
    islandName: "Wano Forge",
    source: "luma",
    location: "Makati Innovation Hub",
    rsvpStatus: "Going · RSVP'd",
    summary:
      "10-hour sprint building visual developer tools with streaming RSC, pgvector retrieval, and tactile keyboard UX.",
    coords: "16°19'N · 122°15'E",
    tags: ["Luma RSVP", "Hackathon", "Full Day"],
    xPercent: 30,
    highlightStat: "10-hour build sprint · Team of 3",
    personalInsight:
      "Scoping ruthlessly in the first 45 minutes beat adding extra AI features—judges remembered the one visual workflow that worked end-to-end without a hiccup.",
    keyTakeaways: [
      "Lock a working vertical slice (UI + streaming response + citation jump) by hour 4 before polishing visuals.",
      "Hybrid BM25 + pgvector search gives much sharper exact-symbol matches for developer docs than embeddings alone.",
      "Pre-seeded demo datasets save pitch decks when conference Wi-Fi drops mid-demo.",
    ],
    organizer: "PH AI & Creative Tech Collective",
    format: "In-Person · 10-Hour Team Hackathon",
    eventOverview:
      "A single-day builder sprint focused on moving beyond plain chat boxes—creating visual, interactive AI tools with fast streaming UIs and grounded citations.",
    agenda: [
      "9:00 AM · Kickoff, theme reveal & team formation",
      "10:00 AM – 5:00 PM · Core build sprint & mentor office hours",
      "5:30 PM · 3-minute live stage demos & judging",
    ],
  },
  {
    id: "sea-ev-4",
    dayNumber: 10,
    dateLabel: "Dec 10 · Day 10",
    timeLabel: "7:00 PM – 8:00 PM",
    title: "Architecture Critique & Systems Design Sync",
    islandName: "Zou Canopy",
    source: "google",
    location: "Google Calendar · Crew Call",
    rsvpStatus: "Confirmed",
    summary:
      "Deep dive on edge caching, Luma + Google Calendar webhook syncing, and zero-downtime Postgres migrations.",
    coords: "17°44'N · 123°08'E",
    tags: ["Google Cal", "Systems", "Remote"],
    xPercent: 70,
    highlightStat: "60-min peer review · 2 architecture RFCs",
    personalInsight:
      "Treating third-party calendar webhooks as untrusted hints and running idempotent background reconciliation eliminates almost every edge-case desync.",
    keyTakeaways: [
      "Design calendar sync jobs to be idempotent by external event UID so webhook retries never duplicate entries.",
      "Stale-while-revalidate edge caching lets public portfolio timelines load in <100ms while still reflecting updates within minutes.",
      "Expand-and-contract schema migrations keep production reads healthy while backfilling new columns.",
    ],
    organizer: "Senior Builders Peer Study Group",
    format: "Remote · Small-Group Architecture Review",
    eventOverview:
      "Monthly peer systems-design roundtable reviewing real production architectures—this session covers calendar webhook pipelines, ISR cache invalidation, and safe Postgres migrations.",
    agenda: [
      "7:00 PM · Walkthrough: Luma & Google Calendar sync state machine",
      "7:25 PM · Failure modes: webhook retries, rate limits & fallback caching",
      "7:45 PM · Zero-downtime Postgres migration checklist",
    ],
  },
  {
    id: "sea-ev-5",
    dayNumber: 15,
    dateLabel: "Dec 15 · Day 15",
    timeLabel: "6:00 PM – 10:00 PM",
    title: "Year-End Indie Builders Demo Night",
    islandName: "Elbaf Harbor",
    source: "luma",
    location: "Ortigas Studio + Stream",
    rsvpStatus: "Going · RSVP'd",
    summary:
      "Showcasing the final One Piece Portfolio V6 live on stage alongside fellow Manila creative developers.",
    coords: "19°02'N · 124°11'E",
    tags: ["Luma RSVP", "Demo Night", "Showcase"],
    xPercent: 38,
    highlightStat: "120+ attendees · Live stage showcase",
    personalInsight:
      "Shipping personal craft in front of a live room turns side projects into real conversations—three of my favorite collaborations started right after a 5-minute demo.",
    keyTakeaways: [
      "Open live demos with the signature interaction in the first 10 seconds before explaining the architecture.",
      "Keep a local fallback build running alongside production so live showcases never stall on venue networks.",
      "Documenting design decisions in public attracts engineers and founders who care about the same level of craft.",
    ],
    organizer: "Indie Builders Manila",
    format: "Hybrid · Stage Demos & Year-End Mixer",
    eventOverview:
      "Annual community showcase celebrating shipped indie products, creative portfolios, and open-source tools built over the year—featuring 10 live 5-minute demos and open networking.",
    agenda: [
      "6:00 PM · Doors open, booths & casual demos",
      "7:00 PM · Main stage lightning showcases (One Piece Portfolio live walkthrough)",
      "8:45 PM · Community awards & year-end builders mixer",
    ],
  },
];

/* =========================================================
   V6 DATA: UNDATED PLANS & GOALS (No Fixed Date Yet!)
   Used by the 3 V6 Brainstorm Experiments (Eternal Pose, Bounty Board, Message Bottles)
   ========================================================= */
export interface UndatedVoyagePlan {
  id: string;
  title: string;
  category: "Certification" | "Build" | "Community" | "Study";
  islandCodename: string;
  stage: "Charging Log Pose" | "Training Arc" | "On the Horizon";
  bountyTier: string;
  bountyValueM: number;
  why: string;
  milestones: string[];
  initialVotes: number;
  accentHex: string;
}

export const UNDATED_VOYAGE_PLANS: UndatedVoyagePlan[] = [
  {
    id: "plan-aws-pro",
    title: "AWS Solutions Architect — Professional",
    category: "Certification",
    islandCodename: "Sky Island · Skypiea",
    stage: "Charging Log Pose",
    bountyTier: "฿ 900,000,000",
    bountyValueM: 900,
    why: "Level up from Associate to multi-region distributed architecture, Terraform IaC automation, and disaster-recovery mastery.",
    milestones: [
      "Complete 40 multi-account VPC & IAM labs",
      "Build automated Terraform failover repo",
      "Score 85%+ on 3 timed practice exams",
    ],
    initialVotes: 24,
    accentHex: "#D97706",
  },
  {
    id: "plan-cka",
    title: "Certified Kubernetes Administrator (CKA)",
    category: "Certification",
    islandCodename: "Punk Hazard Core",
    stage: "On the Horizon",
    bountyTier: "฿ 750,000,000",
    bountyValueM: 750,
    why: "Master production container orchestration, cluster networking, and self-healing workloads without relying on black-box PaaS.",
    milestones: [
      "Spin up bare-metal k3s homelab cluster",
      "Drill etcd backup & RBAC troubleshooting",
      "Pass Killer.sh simulation under 90 mins",
    ],
    initialVotes: 19,
    accentHex: "#0284C7",
  },
  {
    id: "plan-sunny-webgl",
    title: "3D Thousand Sunny WebGL Ocean Sandbox",
    category: "Build",
    islandCodename: "Sabaody Shipyard",
    stage: "Training Arc",
    bountyTier: "฿ 1,200,000,000",
    bountyValueM: 1200,
    why: "Create an interactive cel-shaded ocean shader where visitors steer the Thousand Sunny across floating islands at 60fps.",
    milestones: [
      "Custom GLSL toon water foam shader",
      "Buoyancy physics for the hull & sails",
      "Keyboard + touch helm steering controls",
    ],
    initialVotes: 41,
    accentHex: "#6D28D9",
  },
  {
    id: "plan-sakuga-npm",
    title: "Open-Source React Sakuga Motion Hooks",
    category: "Build",
    islandCodename: "Egghead Open Lab",
    stage: "Charging Log Pose",
    bountyTier: "฿ 820,000,000",
    bountyValueM: 820,
    why: "Package volume-preserving squash-and-stretch, impact frames, and reduced-motion-safe springs into a tiny npm library.",
    milestones: [
      "Zero-dep core under 4 KB gzipped",
      "Interactive docs playground with copyable snippets",
      "Publish v1.0 with full TypeScript types",
    ],
    initialVotes: 33,
    accentHex: "#D91B7A",
  },
  {
    id: "plan-rust-wasm",
    title: "Rust + WebAssembly 2D Physics Engine",
    category: "Study",
    islandCodename: "Wano Steel Dojo",
    stage: "On the Horizon",
    bountyTier: "฿ 680,000,000",
    bountyValueM: 680,
    why: "Push browser particle & spring simulations to silky 120Hz performance while learning low-level memory craft in Rust.",
    milestones: [
      "Finish Rust ownership & wasm-bindgen basics",
      "Port spring solver & benchmark vs JS",
      "Ship live 5,000-particle smoke demo",
    ],
    initialVotes: 16,
    accentHex: "#DC2626",
  },
  {
    id: "plan-anime-jam",
    title: "Host a 24-Hour Anime-UI Creative Jam",
    category: "Community",
    islandCodename: "Dressrosa Colosseum",
    stage: "Training Arc",
    bountyTier: "฿ 550,000,000",
    bountyValueM: 550,
    why: "Gather designers and frontend builders for a joyful weekend jam focused on playful, accessible, non-generic web interfaces.",
    milestones: [
      "Line up 3 design-engineering judges",
      "Publish starter kit & WCAG checklist",
      "Host live Sunday showcase on Luma",
    ],
    initialVotes: 29,
    accentHex: "#15803D",
  },
];

/* =========================================================
   UNIFIED MOCKUP: BOUNTY SUGGESTIONS / TIPS (Required to Raise Bounty!)
   ========================================================= */
export type BountyTipKind = "Feature Idea" | "Study Tip" | "Resource" | "Tool Rec";

export interface BountySuggestion {
  id: string;
  author: string;
  kind: BountyTipKind;
  comment: string;
  time: string;
  boostM: number;
}

export const INITIAL_BOUNTY_SUGGESTIONS: Record<string, BountySuggestion[]> = {
  "plan-aws-pro": [
    {
      id: "bs-1",
      author: "Nico Robin",
      kind: "Study Tip",
      comment:
        "Focus heavily on AWS Organizations SCPs, Transit Gateway routing, and multi-region failover — those show up constantly on SAP-C02!",
      time: "1d ago",
      boostM: 50,
    },
    {
      id: "bs-2",
      author: "Franky",
      kind: "Resource",
      comment:
        "Pair Adrian Cantrill's architecture diagrams with real Terraform modules so every scenario sticks in muscle memory.",
      time: "3d ago",
      boostM: 50,
    },
  ],
  "plan-cka": [
    {
      id: "bs-3",
      author: "Trafalgar Law",
      kind: "Tool Rec",
      comment:
        "Set up kubectl aliases (`k`, `kgp`, `kdesc`) and practice etcd snapshot/restore twice until you can do it blindfolded.",
      time: "2d ago",
      boostM: 50,
    },
  ],
  "plan-sunny-webgl": [
    {
      id: "bs-4",
      author: "Nami",
      kind: "Feature Idea",
      comment:
        "Add a live weather switcher (Calm Belt, Grand Line Storm, Dawn Sunset) so the ocean shader & lighting transform dynamically!",
      time: "5h ago",
      boostM: 50,
    },
    {
      id: "bs-5",
      author: "Usopp",
      kind: "Feature Idea",
      comment:
        "Pressing Spacebar should fire a real 3D Coup de Burst jet launch over the waves with comic speedlines!",
      time: "2d ago",
      boostM: 50,
    },
  ],
  "plan-sakuga-npm": [
    {
      id: "bs-6",
      author: "Sanji",
      kind: "Feature Idea",
      comment:
        "Ship a `useReducedMotionSpring` helper and live interactive storybook sliders so devs can tune squash-and-stretch visually.",
      time: "1d ago",
      boostM: 50,
    },
  ],
  "plan-rust-wasm": [
    {
      id: "bs-7",
      author: "Roronoa Zoro",
      kind: "Resource",
      comment:
        "Benchmark `Float32Array` shared memory views between JS and WASM — avoiding per-frame serialization makes 120Hz effortless.",
      time: "4d ago",
      boostM: 50,
    },
  ],
  "plan-anime-jam": [
    {
      id: "bs-8",
      author: "Brook",
      kind: "Feature Idea",
      comment:
        "Include a 'Best Tactile Micro-Interaction' award category alongside Best Visuals so creative coding details shine!",
      time: "1w ago",
      boostM: 50,
    },
  ],
};

/* =========================================================
   V6 DATA: FULL GUESTBOOK ARCHIVE SEED ENTRIES
   ========================================================= */
export interface GuestbookEntry {
  id: string;
  name: string;
  role: string;
  msg: string;
  time: string;
  crewTag?: string;
}

export const INITIAL_GUESTBOOK_ENTRIES: GuestbookEntry[] = [
  {
    id: "g1",
    name: "Trafalgar Law",
    role: "Staff Architect",
    msg: "ROOM · SHAMBLES! The Observation X-Ray invert lens is dead-on and super fast.",
    time: "2h ago",
    crewTag: "Heart Pirates",
  },
  {
    id: "g2",
    name: "Nami",
    role: "Design Lead",
    msg: "Obsessed with the sticky vertical sea chart — seeing the Thousand Sunny sailing on open water on Day 2 is genius!",
    time: "6h ago",
    crewTag: "Navigator",
  },
  {
    id: "g3",
    name: "Franky",
    role: "Creative Dev",
    msg: "SUUUUPER!! Gear 4 crimson armor spring recoil hits like a Kong Gun!",
    time: "1d ago",
    crewTag: "Shipwright",
  },
  {
    id: "g4",
    name: "Nico Robin",
    role: "Principal Engineer",
    msg: "Making the Road Poneglyph event cards light in Gear 5 mode makes Armament Haki hardening crystal clear now.",
    time: "2d ago",
    crewTag: "Archaeologist",
  },
  {
    id: "g5",
    name: "Roronoa Zoro",
    role: "TypeScript Lead",
    msg: "Cleanest Bento grid on the Grand Line. Got lost looking for Gear 2, ended up warping at 0ms.",
    time: "3d ago",
    crewTag: "Swordsman",
  },
  {
    id: "g6",
    name: "Usopp",
    role: "Product Designer",
    msg: "8,000 devs approved this Wanted Credentials rigging line! Love copying cert IDs in Armament mode.",
    time: "5d ago",
    crewTag: "Sniper",
  },
  {
    id: "g7",
    name: "Sanji",
    role: "Frontend Chef",
    msg: "The typography and spacing are plated to perfection — zero AI-slop anywhere on this deck.",
    time: "1w ago",
    crewTag: "All Blue",
  },
  {
    id: "g8",
    name: "Brook",
    role: "Audio & Motion Dev",
    msg: "YOHOHOHO! Enabling the Gear 5 Drums beat audio made my whole screen dance — even though I have no ears!",
    time: "2w ago",
    crewTag: "Musician",
  },
];
