import { Fragment, createElement, type ReactNode } from "react";
import { useContent } from "./ContentProvider";

/** The built-in wording of the parts that are always on the site. The admin app edits these by key and field. */
export const WORDING = {
  hero: {
    headline: "Full-stack & AI systems engineer.",
    highlight: "Full-stack, AI",
    name: "Reynard John Rabanal",
    intro: "a software engineer, agentic developer, and AI enthusiast based in Manila. I design and build fast web apps, applied AI tools, and reliable products made for real-world use.",
    // Addresses of Rey's own portraits. Blank keeps the built-in one.
    portrait: "", portraitArmament: "", portraitObservation: "",
    gear5: "", gear5Armament: "", gear5Observation: "",
  },
  projects: {
    heading: "Project Bounty Board",
    intro: "Pinned builds from the Grand Line—flagships with architecture snapshots and real impact metrics first, followed by the full crew archive.",
    hidden: "",
  },
  logbook: {
    heading: "About, Experience & Stack",
    intro: "BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP developer, and full-stack builder shipping fast, reliable products.",
    hidden: "",
  },
  hackathons: {
    heading: "Road Poneglyphs & Events",
    intro: "Carved milestones from hackathons, GDG on Campus PUP leadership, and live build sprints.",
    hidden: "",
  },
  certificates: {
    heading: "Marine HQ Warrants & Certs",
    intro: "{count} credentials in one chest, led by the accredited ISC2 Certified in Cybersecurity. Pick one to read it.",
    hidden: "",
  },
  voyage: {
    heading: "Voyage Sea Chart",
    hidden: "",
  },
  goals: {
    heading: "Unclaimed Targets — Raise the Bounty",
    intro: "Want to push a certification or future app build higher on my priority list? Drop a **feature idea, study tip, or resource** on any target to raise its bounty by **+฿50M**!",
    hidden: "",
  },
  nakama: {
    heading: "Sail With My Nakama",
    intro: "The engineers and designers who crew my ship. Pick a sail to visit their site.",
    hidden: "",
  },
  comments: {
    heading: "Comments for Me",
    intro: "Kind words from teammates, friends and visitors. Add yours to the stream.",
    hidden: "",
  },
  contact: {
    heading: "Call the Den Den Mushi",
    note: "Hiring for a full-stack or frontend role, or want to build something together? Write to me.",
  },
  details: {
    fullName: "Reynard John B. Rabanal",
    availability: "Open for Full-Stack & Frontend Roles",
    place: "Manila, Philippines",
    email: "reynard.john.rabanal@gmail.com",
    github: "https://github.com/Reynard-sys",
    linkedin: "https://www.linkedin.com/in/reynard-john-rabanal/",
  },
} as const;
export type WordingKey = keyof typeof WORDING;
type Wording<K extends WordingKey> = Record<keyof (typeof WORDING)[K], string>;

/** Built-in wording with Rey's changes on top. A link or address that isn't valid falls back to the built-in one. */
export function wordingOf<K extends WordingKey>(changed: Record<string, Record<string, string>>, key: K): Wording<K> {
  const out: Record<string, string> = { ...WORDING[key] };
  for (const [name, value] of Object.entries(changed[key] ?? {})) {
    if (!(name in out) || !value) continue;
    if ((name === "github" || name === "linkedin") && !/^https?:\/\/\S+$/i.test(value)) continue;
    if (name === "email" && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(value)) continue;
    out[name] = value;
  }
  return out as Wording<K>;
}
export const useWording = <K extends WordingKey>(key: K) => wordingOf(useContent().wording, key);

/** Words between ** are bold. */
export const bold = (words: string): ReactNode =>
  words.split("**").map((part, i) => createElement(i % 2 ? "strong" : Fragment, { key: i }, part));

/** Where each section that Rey can hide sits on the page. */
export const SECTION_IDS: Record<string, WordingKey> = {
  "gl-projects": "projects", "gl-experience": "logbook", "gl-events": "hackathons", "gl-certs": "certificates",
  "gl-seachart": "voyage", "gl-bounties": "goals", "gl-nakama": "nakama", "gl-comments": "comments",
};
export function useShown(): (id: string) => boolean {
  const { wording } = useContent();
  return (id) => !wording[SECTION_IDS[id]]?.hidden;
}
