import type { GoalData, LogbookPageData, PirateFlag, PublishedEvent } from "../../../packages/content/src/types";
import type { PortfolioCertificate, PortfolioEvent, PortfolioProject } from "@/components/portfolio/portfolioData";

/** One row of the database's `public_content()`. */
export interface ContentRow {
  id: string;
  kind: string;
  position: number;
  data: Record<string, unknown>;
}

/** What the Nakama section draws of a friend. */
export interface CrewFriend {
  id: string;
  name: string;
  crewRole: string;
  discipline: string;
  collabNote: string;
  portfolioUrl: string;
  domainLabel: string;
  /** Empty when there is none. */
  githubUrl: string;
  accentHex: string;
  flag: PirateFlag;
  previewImageUrl?: string;
}

export interface SiteGoal extends GoalData {
  id: string;
}

export interface LogbookPage extends LogbookPageData {
  id: string;
}

/** Everything published, in the shapes the sections draw. */
export interface SiteContent {
  projects: PortfolioProject[];
  hackathons: PortfolioEvent[];
  certificates: PortfolioCertificate[];
  nakama: CrewFriend[];
  logbook: LogbookPage[];
  /** Attended past events and upcoming ones, by start time. */
  events: PublishedEvent[];
  goals: SiteGoal[];
  /** Changed wording, by section key and field. */
  wording: Record<string, Record<string, string>>;
}
