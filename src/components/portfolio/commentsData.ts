export interface PortfolioComment {
  id: string;
  author: string;
  /** Job, team or company, shown under the name. */
  role: string;
  message: string;
  /** Shown as written, e.g. "Jul 2026". */
  dateLabel: string;
  /** Exact time in milliseconds, when known. */
  postedAt?: number;
  projectMention?: string;
  accentHex: string;
  cheers: number;
  /** Approved by Rey to ride the main Knock-Up Stream. */
  featured: boolean;
  /** Posted in this browser session so this visitor can see their note riding the stream. */
  localPreview?: boolean;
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

const MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";

/** Formats a timestamp or ISO string into a short month + year label (e.g. "Dec 2026"). */
export function formatCommentDate(value: string | number): string {
  const ms = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

/** Milliseconds a comment was posted, as closely as it is known. */
export function postedAt(comment: PortfolioComment): number {
  if (comment.postedAt) return comment.postedAt;
  const [month = "", year = ""] = comment.dateLabel.split(" ");
  const m = MONTHS.indexOf(month.slice(0, 3).toLowerCase()) / 3;
  return Number(year) && Number.isInteger(m) && m >= 0 ? Date.UTC(Number(year), m) : 0;
}

export function newestFirst(comments: PortfolioComment[]): PortfolioComment[] {
  return [...comments].sort((a, b) => postedAt(b) - postedAt(a) || a.id.localeCompare(b.id));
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

const CHEERS_STORAGE_KEY = "reynard-portfolio:knockup-cheers:v2";

/** Remembers which comment IDs this browser has cheered. */
export function loadCheeredIds(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CHEERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const liked: Record<string, boolean> = {};
      for (const id of parsed) {
        if (typeof id === "string" && id) liked[id] = true;
      }
      return liked;
    }
    if (parsed && typeof parsed === "object") {
      const liked: Record<string, boolean> = {};
      for (const [id, val] of Object.entries(parsed as Record<string, unknown>)) {
        if (val === true && id) liked[id] = true;
      }
      return liked;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveCheeredIds(liked: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    const ids = Object.keys(liked).filter((id) => liked[id]);
    window.localStorage.setItem(CHEERS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}
