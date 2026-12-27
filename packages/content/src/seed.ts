import { createHash } from "node:crypto";
import {
  BOUNTY_ERAS,
  CREW_MATCHER_ROLES,
  PORTFOLIO_CERTIFICATES,
  PORTFOLIO_EVENTS,
  PORTFOLIO_NOW_STATUS,
  PORTFOLIO_PROJECTS,
} from "../../../src/components/portfolio/portfolioData.ts";
import { NAKAMA_CREW } from "../../../src/components/portfolio/nakama-mockups/nakamaCrew.ts";
import type { PreviewStyleKind } from "../../../src/components/portfolio/nakama-mockups/nakamaCrew.ts";
import type {
  CertificateData,
  HackathonData,
  ItemKind,
  LogbookPageData,
  NakamaData,
  PirateFlag,
  ProjectData,
  SeedItem,
} from "./types.ts";

// UUIDv5 in the standard URL namespace. Keep names independent of display text and order.
const URL_NAMESPACE = Buffer.from("6ba7b8119dad11d180b400c04fd430c8", "hex");

function itemId(kind: ItemKind, oldId: string): string {
  const bytes = createHash("sha1").update(URL_NAMESPACE).update(`${kind}:${oldId}`).digest();
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex", 0, 16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// Same captures and nonempty first part as analysis() in V4DetailModals.tsx.
function splitArchitecture(text: string) {
  const [, problem, action, result] = text.match(/^\w+: (.*) Action: (.*) Result: (.*)$/) ?? [];
  return problem ? { problem, action, result } : null;
}

export const UNSPLIT = PORTFOLIO_PROJECTS
  .filter((project) => !splitArchitecture(project.architecture))
  .map((project) => project.id);

// CrewFlag paints the mark for the preview style, independently of the crew role.
const marks: Record<PreviewStyleKind, PirateFlag> = {
  "webgl-studio": "goggles",
  "motion-reel": "goggles",
  "systems-terminal": "blades",
  "devtools-ide": "blades",
  "ai-editorial": "scholar",
  "data-constellation": "scholar",
  "fintech-ledger": "scholar",
  "cloud-telemetry": "wrenches",
  "hardware-pcb": "wrenches",
  "swiss-design": "pencils",
  "creative-brutalist": "pencils",
  "mobile-craft": "chef",
  "audio-synth": "headphones",
  "sec-audit": "medic",
  "game-voxel": "horns",
};

export const ASSETS_TO_UPLOAD = new Map<string, string>();
for (const friend of NAKAMA_CREW) {
  if (friend.previewImageUrl) {
    ASSETS_TO_UPLOAD.set(itemId("nakama", friend.id), friend.previewImageUrl);
  }
}

// The résumé button goes to the landing page's contact desk (siteNav.ts).
const CONTACT_HREF = "/#gl-contact";

function logbookPages(): (LogbookPageData & { id: string })[] {
  return [
    {
      id: "bio",
      tab: "Bio",
      eyebrow: "Voyage Log · Manila, PH",
      title: "From East Blue Fundamentals to Full-Stack AI",
      blocks: [
        {
          type: "text",
          heading: "",
          body: "I'm Reynard John Rabanal—a builder who loves turning ambitious ideas into shipped software, whether it's real-time computer vision, agentic web apps, or high-craft UI.",
        },
        {
          type: "text",
          heading: "",
          body: "BSIT student at PUP Sta. Mesa (1.18 GWA), GDG on Campus PUP developer, and full-stack builder shipping fast, reliable products.",
        },
        { type: "button", label: "Request my résumé", href: CONTACT_HREF },
        { type: "facts", facts: [{ label: "Availability", value: PORTFOLIO_NOW_STATUS.availability }] },
      ],
    },
    {
      id: "journey",
      tab: "Journey",
      eyebrow: "",
      title: "Experience Timeline",
      blocks: [{
        type: "timeline",
        entries: BOUNTY_ERAS.map((era) => ({
          label: era.year,
          title: era.role,
          body: era.milestone,
        })),
      }],
    },
    {
      id: "stack",
      tab: "Stack",
      eyebrow: "Ship's Inventory · Tech Stack",
      title: "Core Tools & Production Stack",
      blocks: [{
        type: "tags",
        groups: [
          {
            name: "Frontend & UI",
            tags: ["Next.js", "React 19", "TypeScript", "Tailwind CSS", "Three.js"],
          },
          {
            name: "Backend & Systems",
            tags: ["Node.js", "Laravel / PHP", "Java / JDBC", "PostgreSQL", "MySQL"],
          },
          {
            name: "AI, Vision & Agents",
            tags: ["Gemini API", "OpenCV", "Python", "Agentic Workflows", "RAG"],
          },
          {
            name: "Web3, Mobile & Security",
            tags: ["Flutter", "Polkadot / Ink!", "Firebase", "ISC2 CC", "Docker"],
          },
        ],
      }],
    },
    {
      id: "crew",
      tab: "Crew",
      eyebrow: "Crew Roles & Engineering Focus",
      title: "How I Contribute on Any Crew",
      blocks: [{
        type: "roles",
        roles: CREW_MATCHER_ROLES.map((role) => ({
          title: role.title,
          character: role.character,
          body: role.focus,
          accent: role.color,
        })),
      }],
    },
    {
      id: "now",
      tab: "Now",
      eyebrow: "",
      title: "Live Ship Vitals",
      blocks: [{
        type: "now",
        goalId: null,
        location: PORTFOLIO_NOW_STATUS.location,
        availability: PORTFOLIO_NOW_STATUS.availability,
        showMusic: true,
      }],
    },
  ];
}

export function buildSeed(): SeedItem[] {
  const projects = [...PORTFOLIO_PROJECTS].sort(
    (a, b) => Number(b.isEmperorTier) - Number(a.isEmperorTier),
  );

  return [
    ...projects.map<SeedItem>((project, position) => ({
      id: itemId("project", project.id),
      kind: "project",
      position,
      publish: true,
      draft: {
        title: project.title,
        epithet: project.epithet,
        highlight: project.perfMetric,
        summary: project.summary,
        ...(splitArchitecture(project.architecture) ?? {
          problem: project.architecture, action: "", result: "",
        }),
        bounty: project.bounty,
        arcTag: project.arcTag,
        category: project.category,
        ownership: project.ownership,
        featured: project.isEmperorTier,
        repoUrl: project.repoUrl ?? "",
        liveUrl: project.liveUrl ?? "",
        stack: [...project.stack],
        icon: project.kind,
        logo: null,
        pictures: [],
      } satisfies ProjectData,
    })),
    ...PORTFOLIO_EVENTS.map<SeedItem>((event, position) => ({
      id: itemId("hackathon", event.id),
      kind: "hackathon",
      position,
      publish: true,
      draft: {
        title: event.title,
        type: event.eventType,
        dateLabel: event.date,
        location: event.location,
        placement: event.placement,
        summary: event.summary,
        takeaways: [event.takeaway],
        stack: [...event.stack],
        icon: event.kind,
        featured: event.isFeaturedWin,
        projectId: event.projectId ? itemId("project", event.projectId) : null,
        pictures: [],
      } satisfies HackathonData,
    })),
    ...PORTFOLIO_CERTIFICATES.map<SeedItem>((cert, position) => ({
      id: itemId("certificate", cert.id),
      kind: "certificate",
      position,
      publish: true,
      draft: {
        title: cert.title,
        issuer: cert.issuer,
        dateLabel: cert.year,
        type: cert.certType,
        note: cert.note,
        skills: [...cert.verifiedSkills],
        icon: cert.kind,
        file: null,
      } satisfies CertificateData,
    })),
    ...NAKAMA_CREW.map<SeedItem>((friend, position) => ({
      id: itemId("nakama", friend.id),
      kind: "nakama",
      position,
      publish: true,
      draft: {
        name: friend.name,
        handle: friend.handle,
        crewRole: friend.crewRole,
        title: friend.discipline,
        description: friend.collabNote,
        siteUrl: friend.portfolioUrl,
        githubUrl: friend.githubUrl,
        location: friend.location,
        stack: [...friend.stack],
        flag: marks[friend.previewStyle] ?? "goggles",
        accent: friend.accentHex,
        screenshot: null,
      } satisfies NakamaData,
    })),
    ...logbookPages().map<SeedItem>(({ id, ...draft }, position) => ({
      id: itemId("logbook_page", id),
      kind: "logbook_page",
      position,
      publish: id !== "now",
      draft,
    })),
  ];
}
