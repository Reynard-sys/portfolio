export type CommentTag =
  | "Shoutout"
  | "Collab"
  | "UI Craft"
  | "Hackathon"
  | "Arcade"
  | "Visitor";

export interface PortfolioComment {
  id: string;
  author: string;
  handle: string;
  role: string;
  tag: CommentTag;
  message: string;
  dateLabel: string;
  projectMention?: string;
  accentHex: string;
  accentSoft: string;
  cheers: number;
  isUserPost?: boolean;
}

export const COMMENT_TAG_OPTIONS: CommentTag[] = [
  "Shoutout",
  "Collab",
  "UI Craft",
  "Hackathon",
  "Arcade",
  "Visitor",
];

export const COMMENT_ACCENT_PALETTE: Array<{
  name: string;
  hex: string;
  soft: string;
}> = [
  { name: "Gear 5 Violet", hex: "#7C3AED", soft: "#DDD6FE" },
  { name: "Sunny Gold", hex: "#D97706", soft: "#FDE68A" },
  { name: "Sakuga Pink", hex: "#D91B7A", soft: "#FBCFE8" },
  { name: "Grand Blue", hex: "#0284C7", soft: "#BAE6FD" },
  { name: "Zoro Emerald", hex: "#059669", soft: "#A7F3D0" },
  { name: "Red Line Crimson", hex: "#DC2626", soft: "#FECACA" },
];

export const SEED_PORTFOLIO_COMMENTS: PortfolioComment[] = [
  {
    id: "cmt-sparkfest-lead",
    author: "Jules Mendoza",
    handle: "@julesm.dev",
    role: "SparkFest 2026 Teammate",
    tag: "Hackathon",
    projectMention: "AccessPulse",
    message:
      "Reynard kept our whole 4-person sprint calm when the deadline hit. Watching him wire Flutter, Gemini triage, and a clean LGU demo flow overnight was unreal.",
    dateLabel: "Jul 2026",
    accentHex: "#D97706",
    accentSoft: "#FDE68A",
    cheers: 18,
  },
  {
    id: "cmt-gdg-nexus",
    author: "Aira Santos",
    handle: "@airaui",
    role: "GDG PUP Design & Web Peer",
    tag: "Collab",
    projectMention: "GDG PUP Nexus",
    message:
      "Rarely do you hand Figma frames to an engineer and get them back even crisper than the spec. Zero excuses, fast PRs, and real attention to detail.",
    dateLabel: "May 2026",
    accentHex: "#7C3AED",
    accentSoft: "#DDD6FE",
    cheers: 24,
  },
  {
    id: "cmt-kublian-privacy",
    author: "Gab Dela Cruz",
    handle: "@gabdc_sec",
    role: "InnOlympics Team ResistHounds",
    tag: "Hackathon",
    projectMention: "Kublian",
    message:
      "He didn't just chase shiny AI demos—he insisted on ephemeral Firestore sessions and real purge paths so users could actually trust Kublian.",
    dateLabel: "Apr 2026",
    accentHex: "#059669",
    accentSoft: "#A7F3D0",
    cheers: 15,
  },
  {
    id: "cmt-snappystrip",
    author: "Bea Tolentino",
    handle: "@beacreates",
    role: "Creator & SnappyStrip User",
    tag: "UI Craft",
    projectMention: "SnappyStrip",
    message:
      "SnappyStrip is still my go-to photobooth app with friends. Everything feels snappy, playful, and way cleaner than bloated studio tools.",
    dateLabel: "Jun 2026",
    accentHex: "#D91B7A",
    accentSoft: "#FBCFE8",
    cheers: 21,
  },
  {
    id: "cmt-arcade-escape",
    author: "Kian Reyes",
    handle: "@kianbuilds",
    role: "Manila Indie Dev",
    tag: "Arcade",
    projectMention: "The Great Escape",
    message:
      "Came to check your resume, stayed 25 minutes parrying prison wardens in The Great Escape. Having three real playable games inside a portfolio is crazy work.",
    dateLabel: "Dec 2026",
    accentHex: "#0284C7",
    accentSoft: "#BAE6FD",
    cheers: 29,
  },
  {
    id: "cmt-deskatlas",
    author: "Paolo Cruz",
    handle: "@pcruz.sys",
    role: "Systems & Full-Stack Peer",
    tag: "Collab",
    projectMention: "DeskAtlas",
    message:
      "Clean architecture instincts. Whether it's Next.js streaming, Prisma schemas, or 3D shaders, Reynard ships working vertical slices before anyone else finishes setup.",
    dateLabel: "Aug 2026",
    accentHex: "#DC2626",
    accentSoft: "#FECACA",
    cheers: 16,
  },
  {
    id: "cmt-gear5-motion",
    author: "Trisha Lim",
    handle: "@trishal.design",
    role: "Product Designer · BGC",
    tag: "UI Craft",
    projectMention: "One Piece Duality",
    message:
      "The Gear 5 Dawn to Blackbeard Eclipse duality actually respects readability and typography instead of drowning in gimmicks. Easily one of the most memorable PH portfolios.",
    dateLabel: "Nov 2026",
    accentHex: "#7C3AED",
    accentSoft: "#DDD6FE",
    cheers: 32,
  },
  {
    id: "cmt-pup-crew",
    author: "Drei Bautista",
    handle: "@dreib_ph",
    role: "PUP BSIT Builder Crew",
    tag: "Shoutout",
    projectMention: "PUP-iFinder",
    message:
      "From Java Swing labs to AI document platforms and WebGL oceans—always generous helping classmates debug at 2 AM. Keep climbing that bounty, Captain!",
    dateLabel: "Oct 2026",
    accentHex: "#D97706",
    accentSoft: "#FDE68A",
    cheers: 19,
  },
];

const COMMENTS_STORAGE_KEY = "reynard-portfolio:knockup-comments:v1";
const CHEERS_STORAGE_KEY = "reynard-portfolio:knockup-cheers:v1";

export function loadUserComments(): PortfolioComment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COMMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PortfolioComment =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.author === "string" &&
        typeof item.message === "string"
    );
  } catch {
    return [];
  }
}

export function saveUserComments(comments: PortfolioComment[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(comments));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

export function loadCheersState(): {
  extra: Record<string, number>;
  liked: Record<string, boolean>;
} {
  if (typeof window === "undefined") return { extra: {}, liked: {} };
  try {
    const raw = window.localStorage.getItem(CHEERS_STORAGE_KEY);
    if (!raw) return { extra: {}, liked: {} };
    const parsed = JSON.parse(raw);
    return {
      extra: parsed?.extra && typeof parsed.extra === "object" ? parsed.extra : {},
      liked: parsed?.liked && typeof parsed.liked === "object" ? parsed.liked : {},
    };
  } catch {
    return { extra: {}, liked: {} };
  }
}

export function saveCheersState(state: {
  extra: Record<string, number>;
  liked: Record<string, boolean>;
}): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHEERS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}
