import { PORTFOLIO_CERTIFICATES, PORTFOLIO_PROJECTS } from "@/components/portfolio/portfolioData";
import { Compass, Gamepad2, Medal, ScrollText, Users, type LucideIcon } from "lucide-react";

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

/** Same five destinations, same order, in the header, the tab bar, the footer and the Log Pose. */
export const SITE_PAGES: SitePage[] = [
  {
    href: "/projects", label: "Projects", icon: ScrollText, island: "logue", islandName: "Loguetown",
    inside: `All ${PORTFOLIO_PROJECTS.length} projects and case studies`,
    ashore: [
      { shot: "builds", title: "Every project", detail: "SnappyStrip, DeskAtlas and more, with code", href: "/projects" },
      { shot: "case-study", title: "Case studies", detail: "The problem, the build and the result", href: "/projects" },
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
  {
    href: "/play", label: "Arcade", icon: Gamepad2, island: "sabaody", islandName: "Sabaody Park",
    inside: "Three games to play right here",
    ashore: [
      { shot: "king", title: "King of the Seas", detail: "Sail, take forts and duel a captain", href: "/play" },
      { shot: "escape", title: "The Great Escape", detail: "Break out of prison. Plus Davy Back Fight", href: "/play" },
    ],
  },
];

const LANDING_PORTS = ["/honors", "/voyage", "/crew"];

/** The three islands a Log Pose locks on to once it has settled at `pathname`. */
export function nextPorts(pathname: string): SitePage[] {
  const at = SITE_PAGES.findIndex((page) => page.href === pathname);
  if (at < 0) return SITE_PAGES.filter((page) => LANDING_PORTS.includes(page.href));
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
