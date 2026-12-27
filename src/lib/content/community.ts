import { CONTENT_KEY, CONTENT_URL } from "./config";
import {
  COMMENT_ACCENT_PALETTE,
  MAX_MESSAGE_LEN,
  formatCommentDate,
  newestFirst,
  type PortfolioComment,
} from "../../components/portfolio/commentsData";

export type CommunityErrorCode =
  | "limit"
  | "repeat"
  | "links"
  | "invalid"
  | "gone"
  | "network"
  | "unknown";

export class CommunityRequestError extends Error {
  readonly code: CommunityErrorCode;
  readonly status?: number;

  constructor(code: CommunityErrorCode, status?: number) {
    super(communityErrorMessage(code));
    this.name = "CommunityRequestError";
    this.code = code;
    this.status = status;
  }
}

export interface GoalTip {
  id: string;
  goalId: string;
  author: string;
  kind: string;
  message: string;
  /** Stored in berries by the database (e.g. 50_000_000 = 50M). */
  raisedAmount: number;
  /** Raised amount in millions of berries, for display. */
  boostM: number;
  createdAt: string;
  postedAt: number;
  dateLabel: string;
  featured: boolean;
}

export interface PublicCommentsResult {
  comments: PortfolioComment[];
  removedCount: number;
}

export interface PublicGoalTipsResult {
  tips: GoalTip[];
  removedCount: number;
}

export type GoalFilter =
  | "All"
  | "Certification"
  | "Build"
  | "Study"
  | "Community"
  | "Claimed";

const OPEN_GOAL_FILTERS: readonly GoalFilter[] = [
  "All",
  "Certification",
  "Build",
  "Study",
  "Community",
];

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const DEFAULT_ACCENT = COMMENT_ACCENT_PALETTE[0].hex;
export const DEFAULT_TIP_RAISE_BERRIES = 50_000_000;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

const asTimestamp = (iso: string): number => {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
};

/** Converts berries (e.g. 50_000_000) to millions of berries (e.g. 50). */
export function berriesToM(berries: number): number {
  if (!Number.isFinite(berries) || berries <= 0) return 0;
  return berries / 1_000_000;
}

/** Base bounty (in M) plus every non-removed tip's raised amount (stored in berries). */
export function totalGoalBountyM(
  baseBountyM: number,
  tips: ReadonlyArray<{ raisedAmount: number }>
): number {
  const base = Number.isFinite(baseBountyM) && baseBountyM > 0 ? baseBountyM : 0;
  let raisedBerries = 0;
  for (const tip of tips) {
    if (Number.isFinite(tip.raisedAmount) && tip.raisedAmount > 0) {
      raisedBerries += tip.raisedAmount;
    }
  }
  return base + berriesToM(raisedBerries);
}

/** Maps a community API error payload into a known code. */
export function parseCommunityError(status: number, body: unknown): CommunityErrorCode {
  const rec = asRecord(body);
  const raw = typeof rec?.error === "string" ? rec.error.trim().toLowerCase() : "";
  if (
    raw === "limit" ||
    raw === "repeat" ||
    raw === "links" ||
    raw === "invalid" ||
    raw === "gone"
  ) {
    return raw;
  }
  if (status === 429) return "limit";
  if (status === 404 || status === 410) return "gone";
  if (status === 400 || status === 422) return "invalid";
  return "unknown";
}

/** One plain sentence for each failure code, shown directly in the form. */
export function communityErrorMessage(
  code: string | undefined,
  subject: "comment" | "tip" | "cheer" = "comment"
): string {
  switch (code) {
    case "limit":
      return subject === "cheer"
        ? "You are cheering a bit too fast, so please wait a moment and try again."
        : "You are posting too fast, so please wait a few minutes and try again.";
    case "repeat":
      return "You already posted that same message recently.";
    case "links":
      return "Links are not allowed, so please remove any web addresses and try again.";
    case "invalid":
      return subject === "tip"
        ? "Please check your tip and try again."
        : "Please check your name and message and try again.";
    case "gone":
      return subject === "tip"
        ? "This goal is no longer available."
        : "That comment is no longer available.";
    case "network":
      return "Could not reach the server, so please check your connection and try again.";
    default:
      return "Something went wrong while sending, so please try again.";
  }
}

/** Parses the RPC response of `public_comments()`. */
export function adaptPublicComments(payload: unknown): PublicCommentsResult {
  const row = Array.isArray(payload) ? asRecord(payload[0]) : asRecord(payload);
  if (!row) return { comments: [], removedCount: 0 };
  const rawList = Array.isArray(row.comments) ? row.comments : [];
  const comments: PortfolioComment[] = [];
  for (const item of rawList) {
    const rec = asRecord(item);
    if (!rec) continue;
    const id = asString(rec.id).trim();
    const author = asString(rec.author).trim();
    const message = asString(rec.message).trim();
    if (!id || !author || !message) continue;
    const createdAt = asString(rec.created_at);
    const posted = asTimestamp(createdAt);
    const project = asString(rec.project_mention).trim();
    const accent = asString(rec.accent).trim();
    comments.push({
      id,
      author,
      role: asString(rec.role).trim(),
      message: message.slice(0, MAX_MESSAGE_LEN),
      dateLabel: posted ? formatCommentDate(posted) : "",
      postedAt: posted || undefined,
      ...(project ? { projectMention: project } : {}),
      accentHex: HEX_COLOR.test(accent) ? accent : DEFAULT_ACCENT,
      cheers: Math.max(0, Math.floor(Number(rec.cheers) || 0)),
      featured: rec.featured === true,
    });
  }
  return {
    comments: newestFirst(comments),
    removedCount: Math.max(0, Math.floor(Number(row.removed_count) || 0)),
  };
}

/** Splits comments into the featured main stream (plus any local preview ids) and the full list. */
export function splitCommentsForStream(
  comments: ReadonlyArray<PortfolioComment>,
  localStreamIds?: ReadonlySet<string>
): {
  stream: PortfolioComment[];
  all: PortfolioComment[];
  hasAny: boolean;
  hasFeatured: boolean;
} {
  const all = newestFirst([...comments]);
  const hasFeatured = all.some((c) => c.featured);
  const stream = all.filter(
    (c) => c.featured || c.localPreview === true || Boolean(localStreamIds?.has(c.id))
  );
  return {
    stream,
    all,
    hasAny: all.length > 0,
    hasFeatured,
  };
}

/** Orders goal tips newest first, with a stable id tie-breaker. */
export function sortGoalTips(tips: ReadonlyArray<GoalTip>): GoalTip[] {
  return [...tips].sort((a, b) => b.postedAt - a.postedAt || a.id.localeCompare(b.id));
}

/** Newest featured tip for a goal card quote; unfeatured tips are never quoted on the card. */
export function featuredGoalTip(tips: ReadonlyArray<GoalTip>): GoalTip | undefined {
  return sortGoalTips(tips).find((tip) => tip.featured);
}

/** Parses the RPC response of `public_goal_tips(goal_id)`. */
export function adaptPublicGoalTips(payload: unknown): PublicGoalTipsResult {
  const row = Array.isArray(payload) ? asRecord(payload[0]) : asRecord(payload);
  if (!row) return { tips: [], removedCount: 0 };
  const rawList = Array.isArray(row.tips) ? row.tips : [];
  const tips: GoalTip[] = [];
  for (const item of rawList) {
    const rec = asRecord(item);
    if (!rec) continue;
    const id = asString(rec.id).trim();
    const goalId = asString(rec.goal_id).trim();
    const author = asString(rec.author).trim();
    const message = asString(rec.message).trim();
    if (!id || !author || !message) continue;
    const createdAt = asString(rec.created_at);
    const posted = asTimestamp(createdAt);
    const raisedAmount = Math.max(0, Math.floor(Number(rec.raised_amount) || 0));
    tips.push({
      id,
      goalId,
      author,
      kind: asString(rec.kind).trim() || "Feature Idea",
      message: message.slice(0, MAX_MESSAGE_LEN),
      raisedAmount,
      boostM: berriesToM(raisedAmount),
      createdAt,
      postedAt: posted,
      dateLabel: posted ? formatCommentDate(posted) : "",
      featured: rec.featured === true,
    });
  }
  return {
    tips: sortGoalTips(tips),
    removedCount: Math.max(0, Math.floor(Number(row.removed_count) || 0)),
  };
}

/** Available filter tabs for the goals board: Claimed appears only when there are claimed goals. */
export function goalFilters(goals: ReadonlyArray<{ claimed: boolean }>): GoalFilter[] {
  return goals.some((goal) => goal.claimed)
    ? [...OPEN_GOAL_FILTERS, "Claimed"]
    : [...OPEN_GOAL_FILTERS];
}

/** Open goals show under All and their category; claimed ones only under Claimed. */
export function filterGoals<T extends { category: string; claimed: boolean }>(
  goals: ReadonlyArray<T>,
  filter: GoalFilter
): T[] {
  if (filter === "Claimed") return goals.filter((goal) => goal.claimed);
  if (filter === "All") return goals.filter((goal) => !goal.claimed);
  return goals.filter((goal) => !goal.claimed && goal.category === filter);
}

/* ---- Network calls against the shared Supabase project ---- */

const readHeaders = (): HeadersInit => ({
  apikey: CONTENT_KEY,
  Accept: "application/json",
});

const writeHeaders = (): HeadersInit => ({
  apikey: CONTENT_KEY,
  "Content-Type": "application/json",
  Accept: "application/json",
});

export async function fetchPublicComments(signal?: AbortSignal): Promise<PublicCommentsResult> {
  const response = await fetch(`${CONTENT_URL}/rest/v1/rpc/public_comments`, {
    method: "GET",
    headers: readHeaders(),
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Could not load comments (${response.status})`);
  }
  const data: unknown = await response.json();
  return adaptPublicComments(data);
}

export async function fetchGoalTips(
  goalId: string,
  signal?: AbortSignal
): Promise<PublicGoalTipsResult> {
  const url = `${CONTENT_URL}/rest/v1/rpc/public_goal_tips?goal_id=${encodeURIComponent(goalId)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: readHeaders(),
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Could not load goal tips (${response.status})`);
  }
  const data: unknown = await response.json();
  return adaptPublicGoalTips(data);
}

async function postCommunity<T>(body: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${CONTENT_URL}/functions/v1/community`, {
      method: "POST",
      headers: writeHeaders(),
      body: JSON.stringify(body),
    });
  } catch {
    throw new CommunityRequestError("network");
  }
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  if (!response.ok) {
    throw new CommunityRequestError(parseCommunityError(response.status, parsed), response.status);
  }
  return parsed as T;
}

export async function submitComment(input: {
  author: string;
  role: string;
  message: string;
  project: string;
  accent: string;
  website: string;
  waited: number;
}): Promise<{ id: string }> {
  const result = await postCommunity<{ id?: unknown }>({
    action: "comment",
    author: input.author,
    role: input.role,
    message: input.message,
    project: input.project,
    accent: input.accent,
    website: input.website,
    waited: Math.max(0, Math.round(input.waited)),
  });
  const id = typeof result?.id === "string" ? result.id.trim() : "";
  if (!id) throw new CommunityRequestError("unknown");
  return { id };
}

export async function submitGoalTip(input: {
  goalId: string;
  author: string;
  kind: string;
  message: string;
  website: string;
  waited: number;
}): Promise<{ id: string }> {
  const result = await postCommunity<{ id?: unknown }>({
    action: "tip",
    goalId: input.goalId,
    author: input.author,
    kind: input.kind,
    message: input.message,
    website: input.website,
    waited: Math.max(0, Math.round(input.waited)),
  });
  const id = typeof result?.id === "string" ? result.id.trim() : "";
  if (!id) throw new CommunityRequestError("unknown");
  return { id };
}

export async function sendCheer(
  commentId: string,
  cheered: boolean
): Promise<{ ok: true }> {
  await postCommunity<{ ok?: boolean }>({
    action: cheered ? "cheer" : "uncheer",
    commentId,
  });
  return { ok: true };
}
