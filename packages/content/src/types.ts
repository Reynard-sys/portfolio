/**
 * The contract between the database, the admin app and the portfolio.
 * Pure types and constants only: no React, no Node, no Supabase imports.
 */
import type { SeaIsland } from "../../../src/components/portfolio/seaChartIslands";

export type { SeaIsland };

export const ITEM_KINDS = [
  "project", "hackathon", "certificate", "event", "goal", "nakama", "logbook_page", "section",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export interface Picture {
  /** Path inside the `media` bucket, never a full URL. */
  path: string;
  caption: string;
  width: number;
  height: number;
}

export interface VoyageEvent {
  title: string;
  type: string;
  /** ISO 8601 with offset. */
  startsAt: string;
  endsAt: string;
  /** IANA name, "Asia/Manila" unless set. */
  timeZone: string;
  /** Shown publicly at any time: "Taguig", or "Online". */
  city: string;
  /** Public only once the event has ended, or while `showVenue` is on. */
  venue: string;
  showVenue: boolean;
  /** Public under the same rule as `venue`. */
  lumaUrl: string;
  /** Never public. */
  meetingUrl: string;
  organizer: string;
  /** One or two lines on the island's card. */
  blurb?: string;
  /** The event's own description, shown until it ends. */
  overview: string;
  /** Lines like "6:30 PM · Check-in", shown until it ends. */
  agenda?: string[];
  island: SeaIsland;
  attendance: "unanswered" | "attended" | "missed";
  /** Rey's own words, written after attending. */
  summary: string;
  /** Best moment or number, a few words. */
  highlight?: string;
  takeaways: string[];
  pictures: Picture[];
}

/** One event as the portfolio receives it. Private fields are gone or blanked by the database. */
export interface PublishedEvent extends Omit<VoyageEvent, "meetingUrl"> {
  id: string;
}

/** What the Luma feed says about one event. */
export interface LumaEvent {
  uid: string;
  title: string;
  startsAt: string;
  /** Null when the feed gives neither an end nor a duration. */
  endsAt: string | null;
  timeZone: string;
  location: string;
  /** Physical place, or "Online" when the location is only a link. */
  city: string;
  meetingUrl: string;
  lumaUrl: string;
  organizer: string;
  description: string;
  cancelled: boolean;
  /** Registration on the personal calendar, independent of approval in the admin app. */
  registration?: "pending" | "missed";
}

export interface Links {
  repoUrl: string;
  liveUrl: string;
}

export interface ProjectData extends Links {
  title: string;
  epithet: string;
  highlight: string;
  /** Instagram, Facebook and other pages of the project. Missing means none. */
  socials?: string[];
  summary: string;
  /** The modal's own description. Empty or missing means the same as `summary`. */
  detail?: string;
  problem: string;
  action: string;
  result: string;
  bounty: string;
  arcTag: string;
  category: string;
  ownership: string;
  featured: boolean;
  stack: string[];
  /** The poster shows the uploaded logo, or this icon when there is none. */
  icon: "sunny" | "logpose" | "poneglyph" | "grandline";
  logo: Picture | null;
  pictures: Picture[];
}

export interface HackathonData {
  title: string;
  type: string;
  dateLabel: string;
  location: string;
  placement: string;
  summary: string;
  /** The modal's own description. Empty or missing means the same as `summary`. */
  detail?: string;
  takeaways: string[];
  stack: string[];
  icon: ProjectData["icon"];
  featured: boolean;
  /** Id of a project item, or null. */
  projectId: string | null;
  /** Voyage events this entry covers, so they get no automatic stone of their own. */
  eventIds?: string[];
  pictures: Picture[];
}

export interface CertificateData {
  title: string;
  issuer: string;
  dateLabel: string;
  type: string;
  note: string;
  skills: string[];
  icon: ProjectData["icon"];
  /** Path of the PDF or picture in the `media` bucket, or null. */
  file: string | null;
}

export const GOAL_CATEGORIES = ["Certification", "Build", "Community", "Study"] as const;
export interface GoalData {
  title: string;
  category: (typeof GOAL_CATEGORIES)[number];
  why: string;
  /** In millions of berries. */
  bountyM: number;
  accent: string;
  /** Done. It keeps its place on the board under Claimed. */
  claimed: boolean;
}

/** Wording of a fixed part of the site. Only what Rey changed; a missing or blank field keeps the built-in wording. */
export interface SectionData {
  key: string;
  fields: Record<string, string>;
}

export const PIRATE_FLAGS = [
  "goggles", "blades", "scholar", "wrenches", "pencils", "chef", "headphones", "medic", "horns",
  "captain", "compass", "sniper", "spyglass", "megaphone", "crown",
] as const;
export type PirateFlag = (typeof PIRATE_FLAGS)[number];

export interface NakamaData {
  name: string;
  handle: string;
  crewRole: string;
  title: string;
  description: string;
  siteUrl: string;
  githubUrl: string;
  location: string;
  stack: string[];
  flag: PirateFlag;
  accent: string;
  screenshot: Picture | null;
}

export type LogbookBlock =
  | { type: "text"; heading: string; body: string }
  | { type: "timeline"; entries: { label: string; title: string; body: string }[] }
  | { type: "tags"; groups: { name: string; tags: string[] }[] }
  | { type: "roles"; roles: { title: string; character: string; body: string; accent: string }[] }
  | { type: "photos"; pictures: Picture[] }
  | { type: "progress"; entries: { title: string; percent: number; target: string }[] }
  | { type: "facts"; facts: { label: string; value: string }[] }
  /** The goal being built now, location, availability and Spotify. */
  | { type: "now"; goalId: string | null; location: string; availability: string; showMusic: boolean }
  | { type: "quote"; text: string; author: string }
  | { type: "button"; label: string; href: string };

export interface LogbookPageData {
  tab: string;
  eyebrow: string;
  title: string;
  blocks: LogbookBlock[];
}

/** One row ready for `content_items`. */
export interface SeedItem {
  id: string;
  kind: ItemKind;
  position: number;
  draft: object;
  publish: boolean;
}
