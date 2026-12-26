import { PORTFOLIO_CERTIFICATES } from "@/components/portfolio/portfolioData";
import { Compass, House, Medal, Users, type LucideIcon } from "lucide-react";

export interface Snapshot {
  /** `<shot>[-night].webp` in public/images/ashore. */
  shot: string;
  title: string;
  detail: string;
  /** The section it shows, so choosing the picture lands right on it. */
  href: string;
}

export interface SitePage {
  href: string;
  label: string;
  /** What is on the page, in plain words. Always shown next to the label on the Log Pose. */
  inside: string;
  /** Snapshots of the page's sections, taken by scripts/capture-previews.mjs. */
  ashore: [Snapshot, Snapshot];
  icon: LucideIcon;
  /** Where the Log Pose points for this page: `scene-sea-<island>.webp` in public/textures. */
  island: string;
  islandName: string;
}

/** Same four destinations, same order, in the header, the tab bar, the footer and the Log Pose. */
export const SITE_PAGES: SitePage[] = [
  {
    href: "/", label: "Home", icon: House, island: "logue", islandName: "Loguetown",
    inside: "Projects, my logbook and the arcade",
    ashore: [
      { shot: "builds", title: "Every project", detail: "SnappyStrip, DeskAtlas and more, with code", href: "/#gl-projects" },
      { shot: "king", title: "Grand Line Arcade", detail: "Three games to play right here", href: "/#gl-arcade" },
    ],
  },
  {
    href: "/honors", label: "Honors", icon: Medal, island: "skypiea", islandName: "Skypiea",
    inside: "Hackathons and certificates",
    ashore: [
      { shot: "hackathons", title: "Hackathons", detail: "SparkFest, Polkadot, InnOlympics, GDG", href: "/honors#gl-events" },
      { shot: "certificates", title: `${PORTFOLIO_CERTIFICATES.length} certificates`, detail: "ISC2 cybersecurity, Anthropic AI and more", href: "/honors#gl-certs" },
    ],
  },
  {
    href: "/voyage", label: "Voyage", icon: Compass, island: "twincape", islandName: "Reverse Mountain",
    inside: "My event calendar and goals",
    ashore: [
      { shot: "events", title: "Event calendar", detail: "Meetups and deadlines, day by day", href: "/voyage#gl-seachart" },
      { shot: "goals", title: "Goals", detail: "What I’m working toward next", href: "/voyage#gl-bounties" },
    ],
  },
  {
    href: "/crew", label: "Crew", icon: Users, island: "alabasta", islandName: "Alabasta",
    inside: "Friends’ portfolios and comments",
    ashore: [
      { shot: "friends", title: "Friends’ portfolios", detail: "The people I build with, and their sites", href: "/crew#gl-nakama" },
      { shot: "comments", title: "Comments", detail: "Read what people say, or leave a note", href: "/crew#gl-comments" },
    ],
  },
];

/** The other three islands, in the order they come round. From the landing page that is every page but itself. */
export function nextPorts(pathname: string): SitePage[] {
  const at = Math.max(0, SITE_PAGES.findIndex((page) => page.href === pathname));
  return [1, 2, 3].map((n) => SITE_PAGES[(at + n) % SITE_PAGES.length]);
}

export const CONTACT_HREF = "/#gl-contact";

/** Sections that used to live on the landing page, so old links still arrive. */
export const MOVED_SECTIONS: Record<string, string> = {
  "gl-events": "/honors#gl-events",
  "gl-certs": "/honors#gl-certs",
  "gl-seachart": "/voyage#gl-seachart",
  "gl-bounties": "/voyage#gl-bounties",
  "gl-comments": "/crew#gl-comments",
  "gl-nakama": "/crew#gl-nakama",
};
