import {
  GOAL_CATEGORIES,
  PIRATE_FLAGS,
  type GoalData,
  type LogbookBlock,
  type Picture,
  type PirateFlag,
  type PublishedEvent,
} from "../../../packages/content/src/types";
import { SEA_ISLANDS } from "@/components/portfolio/seaChartIslands";
import type { PortfolioCertificate, PortfolioEvent, PortfolioProject } from "@/components/portfolio/portfolioData";
import { mediaUrl } from "./config";
import type { ContentRow, CrewFriend, LogbookPage, SiteContent, SiteGoal } from "./types";

type Data = Record<string, unknown>;

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const strs = (value: unknown) => (Array.isArray(value) ? value.map(str).filter(Boolean) : []);
/** Only web addresses, so a typo or a pasted script can never become a link. */
const web = (value: unknown) => (/^https?:\/\/\S+$/i.test(str(value)) ? str(value) : "");
const icon = (value: unknown): PortfolioProject["kind"] =>
  value === "sunny" || value === "logpose" || value === "poneglyph" ? value : "grandline";

/** Links a button in the logbook may use: this site, the web, mail or phone. */
export const safeHref = (value: string) =>
  /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(value.trim()) ? value.trim() : "";

function project(id: string, d: Data): PortfolioProject {
  return {
    id,
    title: str(d.title),
    epithet: str(d.epithet),
    arcTag: str(d.arcTag),
    bounty: str(d.bounty),
    kind: icon(d.icon),
    category: str(d.category),
    ownership: str(d.ownership).trim(),
    isEmperorTier: d.featured === true,
    repoUrl: web(d.repoUrl) || undefined,
    liveUrl: web(d.liveUrl) || undefined,
    socials: strs(d.socials),
    perfMetric: str(d.highlight),
    summary: str(d.summary),
    detail: str(d.detail) || undefined,
    analysis: { problem: str(d.problem), action: str(d.action), result: str(d.result) },
    stack: strs(d.stack),
    logoUrl: pictures([d.logo])[0] ? mediaUrl(pictures([d.logo])[0].path) : undefined,
    pictures: strip(d.pictures),
  };
}

function hackathon(id: string, d: Data): PortfolioEvent {
  return {
    id,
    projectId: str(d.projectId) || undefined,
    title: str(d.title),
    eventType: str(d.type),
    date: str(d.dateLabel),
    location: str(d.location),
    placement: str(d.placement),
    kind: icon(d.icon),
    isFeaturedWin: d.featured === true,
    summary: str(d.summary),
    detail: str(d.detail) || undefined,
    takeaways: strs(d.takeaways),
    stack: strs(d.stack),
    pictures: strip(d.pictures),
  };
}

/** Voyage events Rey had already written up by hand before stones were made from the voyage. */
const WRITTEN_UP: Record<string, string[]> = {
  // InnOlympics 2026 Hackathon: day 1 and day 2
  "1d39740d-5b81-539a-849a-c1d549d0da25": ["e0e3aad0-008d-40f7-ba62-f2ed50921463", "f26e830d-6e15-4ddc-bff6-6efe67ca87f0"],
  // Manila Hacker's League
  "73bfe7d2-fc6a-442c-af23-e223715ec0b8": ["43cab70e-4e1a-49d8-ae7f-3027ee9cdb6f"],
};

function eventDate({ startsAt, endsAt, timeZone }: PublishedEvent) {
  const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
  const say = (zone: string) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone }).formatRange(Date.parse(startsAt), Date.parse(endsAt));
  try {
    return say(timeZone);
  } catch {
    return say("Asia/Manila");
  }
}

/** The stone an attended voyage event gets until Rey writes a fuller one. */
function stone(e: PublishedEvent): PortfolioEvent {
  return {
    id: e.id,
    title: e.title,
    eventType: e.type || "Event",
    date: eventDate(e),
    location: e.city || e.venue,
    placement: "Attendee",
    kind: "logpose",
    isFeaturedWin: false,
    summary: e.summary || e.blurb || (e.organizer && `Hosted by ${e.organizer.replace(/\.$/, "")}.`),
    takeaways: e.takeaways,
    stack: [],
    pictures: strip(e.pictures),
  };
}

/** Every attended event that has ended, newest first, except those Rey already wrote up. */
function stones(events: PublishedEvent[], rows: ContentRow[]): PortfolioEvent[] {
  const written = new Set(
    rows.filter((row) => row.kind === "hackathon").flatMap((row) => [...strs(row.data.eventIds), ...(WRITTEN_UP[row.id] ?? [])])
  );
  return events
    .filter((e) => e.attendance === "attended" && Date.parse(e.endsAt) <= Date.now() && !written.has(e.id))
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
    .map(stone);
}

function certificate(id: string, d: Data): PortfolioCertificate {
  return {
    id,
    title: str(d.title),
    issuer: str(d.issuer),
    year: str(d.dateLabel),
    certType: str(d.type),
    kind: icon(d.icon),
    note: str(d.note),
    verifiedSkills: strs(d.skills),
    fileUrl: str(d.file) ? mediaUrl(str(d.file)) : undefined,
  };
}

function friend(id: string, d: Data): CrewFriend {
  const site = web(d.siteUrl);
  const shot = d.screenshot && typeof d.screenshot === "object" ? str((d.screenshot as Data).path) : "";
  return {
    id,
    name: str(d.name),
    crewRole: str(d.crewRole),
    discipline: str(d.title),
    collabNote: str(d.description),
    portfolioUrl: site,
    domainLabel: site.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, ""),
    githubUrl: web(d.githubUrl),
    accentHex: /^#[0-9a-f]{6}$/i.test(str(d.accent)) ? str(d.accent) : "#38bdf8",
    flag: PIRATE_FLAGS.includes(d.flag as PirateFlag) ? (d.flag as PirateFlag) : "goggles",
    previewImageUrl: shot ? mediaUrl(shot) : undefined,
  };
}

/** The list each block draws. A block without its list is left out instead of breaking the page. */
const LISTS: Partial<Record<LogbookBlock["type"], string>> = {
  timeline: "entries", tags: "groups", roles: "roles", photos: "pictures", progress: "entries", facts: "facts",
};
const PLAIN = ["text", "now", "quote", "button"];

function isBlock(value: unknown): value is LogbookBlock {
  if (!value || typeof value !== "object") return false;
  const block = value as Data;
  const list = LISTS[block.type as LogbookBlock["type"]];
  if (!list) return PLAIN.includes(block.type as string);
  return Array.isArray(block[list]) &&
    (block.type !== "tags" || (block.groups as Data[]).every((group) => Array.isArray(group?.tags)));
}

function page(id: string, d: Data): LogbookPage {
  return {
    id,
    tab: str(d.tab) || str(d.title),
    eyebrow: str(d.eyebrow),
    title: str(d.title),
    blocks: Array.isArray(d.blocks) ? d.blocks.filter(isBlock) : [],
  };
}

const pictures = (value: unknown): Picture[] =>
  Array.isArray(value) ? value.filter((p): p is Picture => Boolean(p) && typeof p.path === "string" && p.path !== "") : [];

const strip = (value: unknown) =>
  pictures(value).map(({ path, caption, width, height }) => ({ url: mediaUrl(path), caption: str(caption), width: Number(width) || 0, height: Number(height) || 0 }));

function event(id: string, d: Data): PublishedEvent {
  return {
    id,
    title: str(d.title),
    type: str(d.type),
    startsAt: str(d.startsAt),
    endsAt: str(d.endsAt),
    timeZone: str(d.timeZone) || "Asia/Manila",
    city: str(d.city),
    venue: str(d.venue),
    showVenue: d.showVenue === true,
    lumaUrl: web(d.lumaUrl),
    organizer: str(d.organizer),
    blurb: str(d.blurb),
    overview: str(d.overview),
    agenda: strs(d.agenda),
    island: (str(d.island) in SEA_ISLANDS ? str(d.island) : "logue") as PublishedEvent["island"],
    attendance: d.attendance === "attended" ? "attended" : "unanswered",
    summary: str(d.summary),
    highlight: str(d.highlight),
    takeaways: strs(d.takeaways),
    pictures: pictures(d.pictures),
  };
}

function goal(id: string, d: Data): SiteGoal {
  return {
    id,
    title: str(d.title),
    category: GOAL_CATEGORIES.includes(d.category as GoalData["category"]) ? (d.category as GoalData["category"]) : "Build",
    why: str(d.why),
    bountyM: Math.max(0, Number(d.bountyM) || 0),
    accent: /^#[0-9a-f]{6}$/i.test(str(d.accent)) ? str(d.accent) : "#6d28d9",
    claimed: d.claimed === true,
  };
}

function wording(rows: ContentRow[]): SiteContent["wording"] {
  const out: SiteContent["wording"] = {};
  for (const { kind, data } of rows) {
    if (kind !== "section" || !str(data.key) || !data.fields || typeof data.fields !== "object") continue;
    out[str(data.key)] = Object.fromEntries(
      Object.entries(data.fields).map(([name, value]) => {
        const [picture] = pictures([value]);
        return [name, picture ? mediaUrl(picture.path) : value === true ? "yes" : str(value)];
      }).filter(([, value]) => value)
    );
  }
  return out;
}

/** Rows arrive in their published order. A row with no name is skipped, never drawn blank. */
export function toSiteContent(rows: ContentRow[]): SiteContent {
  const of = <T>(kind: string, build: (id: string, data: Data) => T, named = "title") =>
    rows.filter((row) => row.kind === kind && str(row.data[named])).map((row) => build(row.id, row.data));
  const events = of("event", event)
    .filter((e) => Number.isFinite(Date.parse(e.startsAt)) && Number.isFinite(Date.parse(e.endsAt)))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return {
    projects: of("project", project),
    hackathons: [...of("hackathon", hackathon), ...stones(events, rows)],
    certificates: of("certificate", certificate),
    nakama: of("nakama", friend, "name").filter((mate) => mate.portfolioUrl),
    logbook: of("logbook_page", page),
    events,
    goals: of("goal", goal),
    wording: wording(rows),
  };
}
