export type NakamaEmblemKind =
  | "compass"
  | "katana"
  | "scroll"
  | "wrench"
  | "crosshair"
  | "flame"
  | "note"
  | "cross";

export type ShipDeckLevel = "upper" | "interior";

export type PreviewStyleKind =
  | "webgl-studio"
  | "systems-terminal"
  | "ai-editorial"
  | "cloud-telemetry"
  | "swiss-design"
  | "mobile-craft"
  | "audio-synth"
  | "sec-audit"
  | "game-voxel"
  | "data-constellation"
  | "hardware-pcb"
  | "motion-reel"
  | "fintech-ledger"
  | "devtools-ide"
  | "creative-brutalist";

export interface NakamaFriend {
  id: string;
  name: string;
  firstName: string;
  handle: string;
  initials: string;
  crewRole: string;
  discipline: string;
  dream: string;
  oathLine: string;
  collabNote: string;
  portfolioUrl: string;
  domainLabel: string;
  githubUrl: string;
  /** Optional real OG/screenshot URL when wired to live friends */
  previewImageUrl?: string;
  previewStyle: PreviewStyleKind;
  previewHeadline: string;
  previewTagline: string;
  /** Canonical Going Merry / Grand Line ship station */
  station: string;
  stationDeck: ShipDeckLevel;
  stationDetail: string;
  /** Exact % coordinates on GoingMerryFullSvg (1040 x 540 viewBox) */
  stationCoords: { x: number; y: number };
  location: string;
  accentHex: string;
  accentSoft: string;
  emblem: NakamaEmblemKind;
  stack: string[];
  oathShout: string;
  mangaKanji: string;
}

/** Rey's real friends. Every line comes from their own site; the pictures are screenshots of it. */
export const NAKAMA_CREW: NakamaFriend[] = [
  {
    id: "dinon",
    name: "Dinon Isaig",
    firstName: "Dinon",
    handle: "@dinonIsaig",
    initials: "DI",
    crewRole: "Navigator",
    discipline: "Flutter & AI Engineer",
    dream: "To see how far an idea can go in a few days.",
    oathLine: "Pack light, read the terrain first, and take the climb one step at a time!",
    collabNote: "Builds mobile apps, backend APIs and practical AI tools. GabEye is on the App Store, and SkillStage took 2nd at a hackathon.",
    portfolioUrl: "https://dinon-isaig.vercel.app/",
    domainLabel: "dinon-isaig.vercel.app",
    githubUrl: "https://github.com/dinonIsaig",
    previewImageUrl: "/images/crew/dinon.webp",
    previewStyle: "webgl-studio",
    previewHeadline: "Flutter & AI Engineer",
    previewTagline: "An interactive 3D portfolio with ten Philippine hikes mapped from real elevation data.",
    station: "Figurehead Seat",
    stationDeck: "upper",
    stationDetail: "Right atop Going Merry's sheep head, scouting the trail ahead.",
    stationCoords: { x: 80.5, y: 51.5 },
    location: "Manila",
    accentHex: "#C2700A",
    accentSoft: "#FDE68A",
    emblem: "compass",
    stack: ["Flutter", "Dart", "Riverpod"],
    oathShout: "CHART THE SEA!",
    mangaKanji: "航海士",
  },
  {
    id: "gab",
    name: "Gabriel Pelagio",
    firstName: "Gab",
    handle: "@gabiuz",
    initials: "GP",
    crewRole: "Shipwright",
    discipline: "Fullstack & AI Engineer",
    dream: "To make websites feel alive through motion, typography and sound.",
    oathLine: "I'll build it end to end, and make it feel alive!",
    collabNote: "Builds web products end to end, alive with motion, type and sound. The hand behind Kape, GlassFit and GPX Lab.",
    portfolioUrl: "https://gabdev.tech/",
    domainLabel: "gabdev.tech",
    githubUrl: "https://github.com/gabiuz",
    previewImageUrl: "/images/crew/gab.webp",
    previewStyle: "cloud-telemetry",
    previewHeadline: "Fullstack & AI Engineer",
    previewTagline: "Web products built end to end, with a growing focus on design engineering.",
    station: "Gun Deck & Anchor",
    stationDeck: "interior",
    stationDetail: "Lower forward hull, among the anchor chains and structural ribs.",
    stationCoords: { x: 66.5, y: 74.5 },
    location: "Manila",
    accentHex: "#B4232A",
    accentSoft: "#FECACA",
    emblem: "wrench",
    stack: ["Next.js", "Three.js", "FastAPI"],
    oathShout: "SUUUUPER!!",
    mangaKanji: "船大工",
  },
  {
    id: "joyrel",
    name: "Joyrel Baladjay",
    firstName: "Joyrel",
    handle: "@joyyirel",
    initials: "JB",
    crewRole: "Artist",
    discipline: "UI/UX & Creatives",
    dream: "To be part of a tech community that bridges creativity and logic.",
    oathLine: "Steady progress through consistent steps!",
    collabNote: "IT junior at PUP and Learning Committee Head for UI/UX at GDGoC PUP Manila, bridging creativity and logic.",
    portfolioUrl: "https://joyrelgbaladjay.my.canva.site/",
    domainLabel: "joyrelgbaladjay.my.canva.site",
    githubUrl: "https://github.com/joyyirel",
    previewImageUrl: "/images/crew/joyrel.webp",
    previewStyle: "swiss-design",
    previewHeadline: "UI/UX & Creatives",
    previewTagline: "Creative and technical projects for organizations, events and coursework.",
    station: "Tangerine Grove",
    stationDeck: "upper",
    stationDetail: "Sunlit stern roof, under Bell-mère's three tangerine trees.",
    stationCoords: { x: 29, y: 45.5 },
    location: "Manila",
    accentHex: "#4F46E5",
    accentSoft: "#DDD6FE",
    emblem: "crosshair",
    stack: ["Figma", "Canva", "UI/UX"],
    oathShout: "LOCK ON!!",
    mangaKanji: "画家",
  },
];
