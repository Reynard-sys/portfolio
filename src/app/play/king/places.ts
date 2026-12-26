import {
  PORTFOLIO_CERTIFICATES, PORTFOLIO_EVENTS, PORTFOLIO_NOW_STATUS, PORTFOLIO_PROJECTS,
} from "@/components/portfolio/portfolioData";
import type { IsleModel } from "./sim/types";

/** One line on each place, and the dock keeper's portrait in /arcade/crew.webp. */
export const PLACES: Record<IsleModel, { line: string; keeper?: { cell: number; name: string; talk: string } }> = {
  dawn: { line: "Windmills, a good harbour, and the start of everything.", keeper: { cell: 3, name: "Harbour master", talk: "Every King leaves from somewhere. Might as well be here." } },
  baratie: { line: "A restaurant with cannons. The soup is worth the fight.", keeper: { cell: 1, name: "Head cook", talk: "Shells Town eats lone ships. Find yourself a gunner first, up at Syrup Village." } },
  syrup: { line: "A quiet village the cutters would not leave alone." },
  gaimon: { line: "Strange animals guard an old chest, and something that burns." },
  shells: { line: "The Navy's strongest wall in East Blue." },
  twincape: { line: "Two lighthouses mark the way into Paradise.", keeper: { cell: 6, name: "Lighthouse keeper", talk: "Rammers ahead. When one points its nose at you, step aside and shoot its back." } },
  drum: { line: "Snow all year, and the best doctor on the sea." },
  alabasta: { line: "Sand, pillars, and a storm that never left." },
  water7: { line: "The city of shipwrights, built on water.", keeper: { cell: 4, name: "Dock foreman", talk: "Pretty ship. Want her to survive Enies Lobby? Bring coins." } },
  enies: { line: "The island without night. Its doors hold Paradise shut." },
  sabaody: { line: "Bubbles, mangroves, and the last safe harbour.", keeper: { cell: 12, name: "Coating master", talk: "Past here the sea itself will try to eat you. Watch the water." } },
  thriller: { line: "A graveyard of ships with one musician still playing." },
  marineford: { line: "Navy headquarters. Five towers and an admiral." },
  wano: { line: "The Crown sits above the clouds. So does its owner." },
};

export type Relic = { title: string; text: string; url?: string; link?: string };
const project = (i: number): Relic | null => {
  const p = PORTFOLIO_PROJECTS[i];
  const url = p && (p.liveUrl || p.repoUrl);
  return p ? { title: p.title, text: p.summary, ...(url ? { url, link: "Open project" } : {}) } : null;
};
const event = (i: number): Relic | null => {
  const e = PORTFOLIO_EVENTS[i];
  return e ? { title: e.title, text: e.takeaway } : null;
};
const paper = (i: number): Relic | null => {
  const c = PORTFOLIO_CERTIFICATES[i];
  return c ? { title: c.title, text: `${c.issuer}, ${c.year}. ${c.note}` } : null;
};
/** What the real Captain Reynard left on each isle: his work, for whoever sails there. */
export function keepsake(id: IsleModel): Relic | null {
  switch (id) {
    case "dawn":
      return { title: "Reynard Rabanal", text: `${PORTFOLIO_NOW_STATUS.location}. ${PORTFOLIO_NOW_STATUS.availability}.`, url: "mailto:" + PORTFOLIO_NOW_STATUS.email, link: "Send a message" };
    case "baratie": return project(0);
    case "syrup": return project(1);
    case "gaimon": return event(3);
    case "shells": return paper(0);
    case "twincape": return project(2);
    case "drum": return event(0);
    case "alabasta": return event(1);
    case "water7": return project(3);
    case "enies": return paper(1);
    case "sabaody": return project(4);
    case "thriller": return event(2);
    case "marineford": return paper(2);
    case "wano": return project(5);
  }
}
