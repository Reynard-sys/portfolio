export interface PortfolioComment {
  id: string;
  author: string;
  /** Job, team or company, shown under the name. */
  role: string;
  message: string;
  /** Shown as written, e.g. "Jul 2026". Also orders seeds that lack `postedAt`. */
  dateLabel: string;
  /** Exact time in milliseconds, when known. */
  postedAt?: number;
  projectMention?: string;
  accentHex: string;
  cheers: number;
  isUserPost?: boolean;
}

export const MAX_MESSAGE_LEN = 240;

export const COMMENT_ACCENT_PALETTE: Array<{
  name: string;
  hex: string;
}> = [
  { name: "Gear 5 Violet", hex: "#7C3AED" },
  { name: "Sunny Gold", hex: "#D97706" },
  { name: "Sakuga Pink", hex: "#D91B7A" },
  { name: "Grand Blue", hex: "#0284C7" },
  { name: "Zoro Emerald", hex: "#059669" },
  { name: "Red Line Crimson", hex: "#DC2626" },
];

export const SEED_PORTFOLIO_COMMENTS: PortfolioComment[] = [
  {
    id: "cmt-sparkfest-lead",
    author: "Jules Mendoza",
    role: "SparkFest 2026 Teammate",
    projectMention: "AccessPulse",
    message:
      "Reynard kept our whole 4-person sprint calm when the deadline hit. Watching him wire Flutter, Gemini triage, and a clean LGU demo flow overnight was unreal.",
    dateLabel: "Jul 2026",
    accentHex: "#D97706",
    cheers: 18,
  },
  {
    id: "cmt-gdg-nexus",
    author: "Aira Santos",
    role: "GDG PUP Design & Web Peer",
    projectMention: "GDG PUP Nexus",
    message:
      "Rarely do you hand Figma frames to an engineer and get them back even crisper than the spec. Zero excuses, fast PRs, and real attention to detail.",
    dateLabel: "May 2026",
    accentHex: "#7C3AED",
    cheers: 24,
  },
  {
    id: "cmt-kublian-privacy",
    author: "Gab Dela Cruz",
    role: "InnOlympics Team ResistHounds",
    projectMention: "Kublian",
    message:
      "He didn't just chase shiny AI demos—he insisted on ephemeral Firestore sessions and real purge paths so users could actually trust Kublian.",
    dateLabel: "Apr 2026",
    accentHex: "#059669",
    cheers: 15,
  },
  {
    id: "cmt-snappystrip",
    author: "Bea Tolentino",
    role: "Creator & SnappyStrip User",
    projectMention: "SnappyStrip",
    message:
      "SnappyStrip is still my go-to photobooth app with friends. Everything feels snappy, playful, and way cleaner than bloated studio tools.",
    dateLabel: "Jun 2026",
    accentHex: "#D91B7A",
    cheers: 21,
  },
  {
    id: "cmt-arcade-escape",
    author: "Kian Reyes",
    role: "Manila Indie Dev",
    projectMention: "The Great Escape",
    message:
      "Came to check your resume, stayed 25 minutes parrying prison wardens in The Great Escape. Having three real playable games inside a portfolio is crazy work.",
    dateLabel: "Dec 2026",
    accentHex: "#0284C7",
    cheers: 29,
  },
  {
    id: "cmt-deskatlas",
    author: "Paolo Cruz",
    role: "Systems & Full-Stack Peer",
    projectMention: "DeskAtlas",
    message:
      "Clean architecture instincts. Whether it's Next.js streaming, Prisma schemas, or 3D shaders, Reynard ships working vertical slices before anyone else finishes setup.",
    dateLabel: "Aug 2026",
    accentHex: "#DC2626",
    cheers: 16,
  },
  {
    id: "cmt-gear5-motion",
    author: "Trisha Lim",
    role: "Product Designer · BGC",
    projectMention: "One Piece Duality",
    message:
      "The Gear 5 Dawn to Blackbeard Eclipse duality actually respects readability and typography instead of drowning in gimmicks. Easily one of the most memorable PH portfolios.",
    dateLabel: "Nov 2026",
    accentHex: "#7C3AED",
    cheers: 32,
  },
  {
    id: "cmt-pup-crew",
    author: "Drei Bautista",
    role: "PUP BSIT Builder Crew",
    projectMention: "PUP-iFinder",
    message:
      "From Java Swing labs to AI document platforms and WebGL oceans—always generous helping classmates debug at 2 AM. Keep climbing that bounty, Captain!",
    dateLabel: "Oct 2026",
    accentHex: "#D97706",
    cheers: 19,
  },
];

const MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";

/** Milliseconds a comment was posted, as closely as it is known. */
export function postedAt(comment: PortfolioComment): number {
  if (comment.postedAt) return comment.postedAt;
  const [month = "", year = ""] = comment.dateLabel.split(" ");
  const m = MONTHS.indexOf(month.slice(0, 3).toLowerCase()) / 3;
  return Number(year) && Number.isInteger(m) && m >= 0 ? Date.UTC(Number(year), m) : 0;
}

export function newestFirst(comments: PortfolioComment[]): PortfolioComment[] {
  return [...comments].sort((a, b) => postedAt(b) - postedAt(a));
}

/** Matches every typed word against the name, role, project and message. */
export function searchComments(comments: PortfolioComment[], query: string): PortfolioComment[] {
  const plain = (text: string) =>
    text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return comments;
  return comments.filter((c) => {
    const text = plain(`${c.author} ${c.role} ${c.projectMention ?? ""} ${c.message}`);
    return words.every((word) => text.includes(word));
  });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((part) => [...part][0]).join("").toUpperCase() || "?";
}

const COMMENTS_STORAGE_KEY = "reynard-portfolio:knockup-comments:v1";
const CHEERS_STORAGE_KEY = "reynard-portfolio:knockup-cheers:v1";

export function loadUserComments(): PortfolioComment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COMMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          typeof item?.id === "string" &&
          typeof item.author === "string" &&
          typeof item.message === "string"
      )
      .map(
        (item): PortfolioComment => ({
          id: item.id,
          author: item.author,
          role: typeof item.role === "string" ? item.role : "",
          message: item.message.slice(0, MAX_MESSAGE_LEN),
          dateLabel: typeof item.dateLabel === "string" ? item.dateLabel : "",
          // Comments saved before `postedAt` existed carry their time in the id
          postedAt: Number(item.postedAt) || Number(item.id.split("-").pop()) || undefined,
          projectMention:
            typeof item.projectMention === "string" ? item.projectMention : undefined,
          accentHex: /^#[0-9a-f]{6}$/i.test(item.accentHex)
            ? item.accentHex
            : COMMENT_ACCENT_PALETTE[0].hex,
          cheers: Number(item.cheers) || 0,
          isUserPost: true,
        })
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
