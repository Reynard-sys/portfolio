import { SEA_ISLANDS } from "@/components/portfolio/seaChartIslands";
import { WORDING, type WordingKey } from "@/lib/content/wording";
import type { Attributes, ItemKind } from "./shapes";

/** Where visitors see a field: on the page, in the window a card opens, or both. */
export type Place = "site" | "modal";

type Kind =
  | "text" | "long" | "url" | "email" | "when" | "lines" | "tags" | "choice" | "suggest" | "switch" | "color" | "number"
  | "logo" | "picture" | "pictures" | "file" | "island" | "own" | "project" | "goal" | "event" | "flag" | "blocks";
export interface Field {
  key: string;
  label: string;
  kind: Kind;
  at: Place | "both";
  note?: string;
  options?: readonly string[];
  labels?: Record<string, string>;
  max?: number;
  /** Shown only while this is true of the item. */
  when?: (item: Attributes) => boolean;
}
export interface Form {
  /** What the card is called on the site, and what it opens. No modal: one place only. */
  site: string;
  modal?: string;
  fields: Field[];
  /** Said above the modal's fields when it holds more than Rey's own words. */
  modalNote?: string;
}
export interface SectionInfo {
  id: string;
  name: string;
  one: string;
  kind: ItemKind;
}

export const SECTIONS: SectionInfo[] = [
  { id: "projects", name: "Projects", one: "project", kind: "project" },
  { id: "hackathons", name: "Hackathons and events", one: "event", kind: "hackathon" },
  { id: "certificates", name: "Certificates", one: "certificate", kind: "certificate" },
  { id: "nakama", name: "Nakama", one: "friend", kind: "nakama" },
  { id: "logbook", name: "Logbook", one: "page", kind: "logbook_page" },
  { id: "goals", name: "Goals", one: "goal", kind: "goal" },
  { id: "pages", name: "Page wording", one: "part", kind: "section" },
];
export const EVENTS: SectionInfo = { id: "events", name: "Voyage", one: "event", kind: "event" };

/** The parts that always exist. Fixed ids, so two devices never make two of one. */
export const PARTS: Record<string, { key: WordingKey; name: string; note: string }> = {
  "5ec71000-0000-4000-8000-000000000001": { key: "hero", name: "Hero", note: "Intro and portraits" },
  "5ec71000-0000-4000-8000-000000000002": { key: "contact", name: "Contact", note: "Heading and invitation" },
  "5ec71000-0000-4000-8000-000000000003": { key: "details", name: "Your details", note: "Availability, email and links, also in the footer" },
  "5ec71000-0000-4000-8000-000000000004": { key: "projects", name: "Projects", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000005": { key: "logbook", name: "Logbook", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000006": { key: "hackathons", name: "Hackathons and events", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000007": { key: "certificates", name: "Certificates", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000008": { key: "voyage", name: "Voyage", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000009": { key: "goals", name: "Goals", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000010": { key: "nakama", name: "Nakama", note: "Section title, or hide it" },
  "5ec71000-0000-4000-8000-000000000011": { key: "comments", name: "Comments", note: "Section title, or hide it" },
};

export const ended = (item: Attributes) => Date.parse(text(item.endsAt)) <= Date.now();
const upcoming = (item: Attributes) => !ended(item);
const EVENT_TYPES = ["Hackathon", "Tech Conference", "Dev Jam", "Workshop"] as const;
const GOAL_COLORS = ["#27518c", "#d97706", "#0d9488", "#b4232a", "#2563eb", "#be185d"] as const;

/** Matches what each card and modal shows on the portfolio today, in the same order. */
const FORMS: Partial<Record<ItemKind, Form>> = {
  project: {
    site: "Poster",
    modal: "Case study",
    fields: [
      { key: "ownership", label: "Your role", kind: "suggest", options: ["Author", "Lead", "Contributor"], note: "Pick one or type your own", at: "both" },
      { key: "featured", label: "Flagship", kind: "switch", note: "Pins it to the front of the board", at: "site" },
      { key: "logo", label: "Logo", kind: "logo", options: ["sunny", "logpose", "poneglyph", "grandline"], at: "site" },
      { key: "epithet", label: "Tagline", kind: "text", note: "The small line beside the logo", at: "site" },
      { key: "highlight", label: "Highlight", kind: "text", note: "Your best result, in a few words", at: "site" },
      { key: "bounty", label: "Bounty", kind: "text", at: "modal" },
      { key: "arcTag", label: "Year and type", kind: "text", at: "modal" },
      { key: "category", label: "Category", kind: "suggest", options: ["Full-Stack", "AI & Vision", "Web3 & Security", "Mobile"], note: "Also used by the board's filter. Pick one or type a new one", at: "both" },
      { key: "title", label: "Title", kind: "text", at: "both" },
      { key: "summary", label: "Description", kind: "long", note: "The poster shows the first three lines", at: "site" },
      { key: "detail", label: "Description", kind: "own", at: "modal" },
      { key: "problem", label: "Problem", kind: "long", at: "modal" },
      { key: "action", label: "Action", kind: "long", at: "modal" },
      { key: "result", label: "Result", kind: "long", at: "modal" },
      { key: "pictures", label: "Pictures", kind: "pictures", at: "modal" },
      { key: "stack", label: "Tech stack", kind: "tags", note: "The poster shows the first four", at: "site" },
      { key: "repoUrl", label: "Code link", kind: "url", at: "both" },
      { key: "liveUrl", label: "Live link", kind: "url", at: "both" },
      { key: "socials", label: "Social links", kind: "lines", note: "Instagram, Facebook or any other page of this project", at: "modal" },
    ],
  },
  hackathon: {
    site: "Stone",
    modal: "Details",
    fields: [
      { key: "type", label: "Type", kind: "suggest", options: EVENT_TYPES, at: "modal" },
      { key: "title", label: "Title", kind: "text", at: "both" },
      { key: "placement", label: "Result", kind: "text", at: "both" },
      { key: "dateLabel", label: "Date", kind: "text", at: "both" },
      { key: "location", label: "Location", kind: "text", at: "both" },
      { key: "pictures", label: "Pictures", kind: "pictures", at: "modal" },
      { key: "summary", label: "Description", kind: "long", at: "site" },
      { key: "detail", label: "Description", kind: "own", at: "modal" },
      { key: "takeaways", label: "Key takeaways", kind: "lines", at: "modal" },
      { key: "stack", label: "Tech stack", kind: "tags", note: "The stone shows the first four", at: "site" },
      { key: "projectId", label: "Linked project", kind: "project", note: "Add the project first, then pick it here. It shows once the project is live", at: "site" },
      { key: "eventIds", label: "Voyage event", kind: "event", note: "So the same event is not shown twice", at: "site" },
    ],
  },
  certificate: {
    site: "Warrant",
    modal: "Opened warrant",
    fields: [
      { key: "type", label: "Type", kind: "choice", options: ["Learning Cert", "Hackathon Cert", "Recognition"], note: "Sets the label and wax seal. An issuer containing the word Accredited gets its own gold seal", at: "both" },
      { key: "dateLabel", label: "Date", kind: "text", at: "both" },
      { key: "title", label: "Title", kind: "text", at: "both" },
      { key: "issuer", label: "Issued by", kind: "text", at: "both" },
      { key: "note", label: "Note", kind: "long", at: "modal" },
      { key: "skills", label: "Skills", kind: "tags", at: "both" },
      { key: "file", label: "Certificate file", kind: "file", note: "PDF or picture. Opens from View certificate", at: "modal" },
    ],
  },
  event: {
    site: "Island card",
    modal: "Event page",
    fields: [
      { key: "island", label: "Island", kind: "island", at: "both" },
      { key: "title", label: "Title", kind: "text", at: "both" },
      { key: "startsAt", label: "Starts", kind: "when", at: "both" },
      { key: "endsAt", label: "Ends", kind: "when", at: "both" },
      { key: "attendance", label: "Did you go?", kind: "choice", options: ["attended", "missed"], labels: { attended: "Attended", missed: "Missed" }, note: "Only attended events stay on the site", at: "site", when: ended },
      { key: "city", label: "City", kind: "text", note: "All visitors see of the place until the event ends", at: "both" },
      { key: "venue", label: "Venue", kind: "text", at: "both" },
      { key: "showVenue", label: "Show the venue now", kind: "switch", note: "Otherwise the venue and Luma link appear after the event ends", at: "both", when: upcoming },
      { key: "blurb", label: "Short description", kind: "long", at: "site" },
      { key: "organizer", label: "Organizer", kind: "text", at: "modal" },
      { key: "lumaUrl", label: "Luma link", kind: "url", at: "modal" },
      { key: "meetingUrl", label: "Meeting link", kind: "url", note: "Only for you. Never shown on the site", at: "modal", when: upcoming },
      { key: "overview", label: "About the event", kind: "long", at: "modal", when: upcoming },
      { key: "agenda", label: "Schedule", kind: "lines", note: "Start each line with a time, like 6:30 PM · Check-in", at: "modal", when: upcoming },
      { key: "type", label: "Type", kind: "suggest", options: EVENT_TYPES, note: "Labels the stone in Hackathons and events", at: "modal", when: ended },
      { key: "summary", label: "Your summary", kind: "long", at: "modal", when: ended },
      { key: "highlight", label: "Highlight", kind: "text", at: "modal", when: ended },
      { key: "takeaways", label: "Key takeaways", kind: "lines", at: "modal", when: ended },
      { key: "pictures", label: "Pictures", kind: "pictures", at: "modal", when: ended },
    ],
  },
  goal: {
    site: "Lantern",
    modal: "Suggest a tip",
    modalNote: "Visitors leave tips here, so it reuses everything from the lantern.",
    fields: [
      { key: "category", label: "Category", kind: "choice", options: ["Certification", "Build", "Community", "Study"], at: "both" },
      { key: "accent", label: "Color", kind: "color", options: GOAL_COLORS, at: "both" },
      { key: "title", label: "Title", kind: "text", at: "both" },
      { key: "bountyM", label: "Bounty in millions", kind: "number", at: "both" },
      { key: "why", label: "Why it matters", kind: "long", at: "both" },
    ],
  },
  nakama: {
    site: "Sail and card",
    fields: [
      { key: "name", label: "Name", kind: "text", at: "site" },
      { key: "siteUrl", label: "Portfolio link", kind: "url", note: "A friend shows on the site once this is filled in", at: "site" },
      { key: "title", label: "What they do", kind: "text", at: "site" },
      { key: "crewRole", label: "Crew role", kind: "suggest", options: ["Navigator", "Swordsman", "Sniper", "Cook", "Doctor", "Archaeologist", "Shipwright", "Musician", "Helmsman"], at: "site" },
      { key: "description", label: "Description", kind: "long", at: "site" },
      { key: "flag", label: "Pirate flag", kind: "flag", at: "site" },
      { key: "accent", label: "Color", kind: "color", at: "site" },
      { key: "screenshot", label: "Picture of their site", kind: "picture", note: "Shown on the sail. Without one, the sail shows their flag", at: "site" },
      { key: "githubUrl", label: "GitHub link", kind: "url", at: "site" },
    ],
  },
  logbook_page: {
    site: "Page",
    fields: [
      { key: "tab", label: "Tab name", kind: "text", note: "One short word", at: "site" },
      { key: "eyebrow", label: "Small line above the title", kind: "text", at: "site" },
      { key: "title", label: "Title", kind: "text", at: "site" },
      { key: "blocks", label: "On this page", kind: "blocks", at: "site" },
    ],
  },
};
const portrait = (key: string, label: string): Field => ({ key, label, kind: "picture", at: "site" });
const titled = (note?: string, intro = true): Form => ({
  site: "Section",
  fields: [
    { key: "heading", label: "Title", kind: "text", at: "site" },
    ...(intro ? [{ key: "intro", label: "Intro", kind: "long", note: `Put ** around words to make them bold${note ? `. ${note}` : ""}`, at: "site" } as Field] : []),
    { key: "hidden", label: "Hide this section", kind: "switch", note: "Nothing in it is deleted", at: "site" },
  ],
});
const SECTION_FORMS: Record<WordingKey, Form> = {
  projects: titled(),
  logbook: titled("Shown on desktop only"),
  hackathons: titled(),
  certificates: titled("{count} becomes the number of certificates"),
  voyage: titled(undefined, false),
  goals: titled(),
  nakama: titled(),
  comments: titled(),
  hero: {
    site: "Hero",
    fields: [
      { key: "name", label: "Name", kind: "text", note: "Follows “I'm”", at: "site" },
      { key: "intro", label: "Intro", kind: "long", note: "Continues the sentence after your name", at: "site" },
      { ...portrait("portrait", "Portrait"), note: "Square. Without your own pictures, the current ones stay. Use the same pose for each set, since they change on the spot" },
      portrait("portraitArmament", "Portrait, Armament Haki"),
      portrait("portraitObservation", "Portrait, Observation Haki"),
      portrait("gear5", "Gear 5 portrait"),
      portrait("gear5Armament", "Gear 5, Armament Haki"),
      portrait("gear5Observation", "Gear 5, Observation Haki"),
    ],
  },
  contact: {
    site: "Contact",
    fields: [
      { key: "heading", label: "Heading", kind: "text", at: "site" },
      { key: "note", label: "Invitation", kind: "long", at: "site" },
    ],
  },
  details: {
    site: "Contact and footer",
    fields: [
      { key: "fullName", label: "Full name", kind: "text", at: "site" },
      { key: "availability", label: "Availability", kind: "text", at: "site" },
      { key: "place", label: "Place", kind: "text", at: "site" },
      { key: "email", label: "Email", kind: "email", at: "site" },
      { key: "github", label: "GitHub", kind: "url", at: "site" },
      { key: "linkedin", label: "LinkedIn", kind: "url", at: "site" },
    ],
  },
};
export const formOf = (kind: ItemKind, id: string): Form => (kind === "section" ? SECTION_FORMS[PARTS[id]?.key ?? "hero"] : FORMS[kind]!);

/** The fields a form edits. Fixed parts keep theirs one level down, over the built-in wording. */
export const flat = (kind: ItemKind, id: string, data: Attributes): Attributes =>
  kind === "section" ? { ...WORDING[PARTS[id]?.key ?? "hero"], ...(data.fields as Attributes) } : data;
export const unflat = (kind: ItemKind, id: string, item: Attributes): Attributes =>
  kind === "section" ? { key: PARTS[id].key, fields: item } : item;

export const ISLANDS = Object.keys(SEA_ISLANDS) as (keyof typeof SEA_ISLANDS)[];
export const shows = (field: Field, place: Place, item: Attributes) => (field.at === "both" || field.at === place) && (field.when?.(item) ?? true);
export const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");
export const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export const titleOf = (kind: ItemKind, id: string, data: Attributes): string =>
  kind === "section" ? (PARTS[id]?.name ?? "") : text(kind === "nakama" ? data.name : data.title).trim();
export function noteOf(kind: ItemKind, id: string, data: Attributes): string {
  switch (kind) {
    case "project": return text(data.category);
    case "hackathon": return text(data.dateLabel);
    case "certificate": return text(data.issuer);
    case "nakama": return text(data.title);
    case "logbook_page": return text(data.tab);
    case "goal": return data.claimed ? "Claimed" : text(data.category);
    case "section": return PARTS[id]?.note ?? "";
    default: return text(data.city);
  }
}

/** A new item. Every list and picture field is present, so the site never meets a missing one. */
export function blank(kind: ItemKind, id: string): Attributes {
  switch (kind) {
    case "project":
      return {
        title: "", epithet: "", highlight: "", socials: [], summary: "", detail: "", problem: "", action: "", result: "", bounty: "", arcTag: String(new Date().getFullYear()),
        category: "Full-Stack", ownership: "Author", featured: false, stack: [], icon: "sunny", logo: null, pictures: [], repoUrl: "", liveUrl: "",
      };
    case "hackathon":
      return { title: "", type: "Hackathon", dateLabel: "", location: "", placement: "", summary: "", detail: "", takeaways: [], stack: [], icon: "logpose", featured: false, projectId: null, eventIds: [], pictures: [] };
    case "certificate":
      return { title: "", issuer: "", dateLabel: "", type: "Learning Cert", note: "", skills: [], icon: "poneglyph", file: null };
    case "goal":
      return { title: "", category: "Build", why: "", bountyM: 100, accent: "#27518c", claimed: false };
    case "nakama":
      return { name: "", handle: "", crewRole: "", title: "", description: "", siteUrl: "", githubUrl: "", location: "", stack: [], flag: "goggles", accent: "#6d28d9", screenshot: null };
    case "logbook_page":
      return { tab: "", eyebrow: "", title: "", blocks: [{ type: "text", heading: "", body: "" }] };
    case "section":
      return { key: PARTS[id]?.key, fields: {} };
    case "event":
      return {
        title: "", type: "", startsAt: "", endsAt: "", timeZone: "Asia/Manila", city: "", venue: "", showVenue: false, lumaUrl: "", meetingUrl: "", organizer: "",
        blurb: "", overview: "", agenda: [], island: "logue", attendance: "unanswered", summary: "", highlight: "", takeaways: [], pictures: [],
      };
  }
}
export const newId = () => crypto.randomUUID();
