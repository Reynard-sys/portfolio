import {
  PORTFOLIO_CERTIFICATES, PORTFOLIO_EVENTS, PORTFOLIO_NOW_STATUS, PORTFOLIO_PROJECTS,
} from "@/components/portfolio/portfolioData";
import type { IsleModel } from "./sim/types";

/** Port characters share their portraits with the character log. */
export const PLACES: Record<IsleModel, { line: string; keeper?: { portrait: string; name: string; talk: string } }> = {
  dawn: { line: "Windmills, a good harbour, and the start of everything.", keeper: { portrait: "makino", name: "Makino", talk: "I packed a little extra for the crossing. Bring me a good story when you come home." } },
  baratie: { line: "A restaurant with cannons. The soup is worth the fight.", keeper: { portrait: "zeff", name: "Zeff", talk: "Finish your soup. Then go fetch that gunner Usopp from Syrup Village before you take on Morgan." } },
  syrup: { line: "A quiet village the cutters would not leave alone." },
  gaimon: { line: "Strange animals guard an old chest, and something that burns." },
  shells: { line: "The Navy's strongest wall in East Blue." },
  twincape: { line: "Two lighthouses mark the way into Paradise.", keeper: { portrait: "crocus", name: "Crocus", talk: "Those rammers turn slower than Laboon. Let one charge, slip past and fire at its stern." } },
  drum: { line: "Snow all year, and the best doctor on the sea." },
  alabasta: { line: "Sand, pillars, and a storm that never left." },
  water7: { line: "The city of shipwrights, built on water.", keeper: { portrait: "iceburg", name: "Iceburg", talk: "Hear that creak? Your ship’s telling you where she needs work. Let’s fix her up before Enies Lobby." } },
  enies: { line: "The island without night. Its doors hold Paradise shut." },
  sabaody: { line: "Bubbles, mangroves, and the last safe harbour.", keeper: { portrait: "rayleigh", name: "Silvers Rayleigh", talk: "The coating’s ready. Keep an eye on the water. Even a Sea King gives itself away before it strikes." } },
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
