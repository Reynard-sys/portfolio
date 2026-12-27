import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { NAKAMA_CREW } from "../../../src/components/portfolio/nakama-mockups/nakamaCrew.ts";
import {
  BOUNTY_ERAS,
  CREW_MATCHER_ROLES,
  PORTFOLIO_CERTIFICATES,
  PORTFOLIO_EVENTS,
  PORTFOLIO_NOW_STATUS,
  PORTFOLIO_PLANNED_TODOS,
  PORTFOLIO_PROJECTS,
  SEA_CHART_DATED_EVENTS,
  UNDATED_VOYAGE_PLANS,
} from "../../../src/components/portfolio/portfolioData.ts";
import { ASSETS_TO_UPLOAD, buildSeed, UNSPLIT } from "../src/seed.ts";
import type { LogbookPageData, ProjectData } from "../src/types.ts";

const items = buildSeed();
const projects = items.filter((item) => item.kind === "project");
const hackathons = items.filter((item) => item.kind === "hackathon");
const certificates = items.filter((item) => item.kind === "certificate");
const friends = items.filter((item) => item.kind === "nakama");
const pages = items.filter((item) => item.kind === "logbook_page");

test("imports only the five expected collections with contiguous display positions", () => {
  assert.equal(items.length, 36);
  const groups = [projects, hackathons, certificates, friends, pages];
  assert.deepEqual(groups.map((group) => group.length), [15, 4, 9, 3, 5]);
  for (const group of groups) {
    group.forEach((item, index) => assert.equal(item.position, index));
  }
  assert.deepEqual(items.filter((item) => !item.publish), [pages[4]]);
});

test("UUIDs are unique, stable across builds and independent of mutable output", () => {
  assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  for (const { id } of items) {
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  }
  // UUIDv5(URL, "project:snappystrip") and UUIDv5(URL, "logbook_page:bio").
  assert.equal(projects[0].id, "5887fdf5-edda-5729-8158-10ce3823ae0c");
  assert.equal(pages[0].id, "d2d7b424-6da8-5134-8282-9351f7c9e8ac");
  const copy = buildSeed();
  assert.deepEqual(copy, items);
  (copy.find((item) => item.kind === "project")!.draft as ProjectData).stack.pop();
  (copy.find((item) => item.kind === "logbook_page")!.draft as LogbookPageData).blocks.pop();
  assert.deepEqual(buildSeed(), items);
  assert.notDeepEqual(copy, items);
});

test("projects keep display order, visible fields and every word of all three analysis parts", () => {
  assert.deepEqual(UNSPLIT, []);
  const ordered = [
    ...PORTFOLIO_PROJECTS.filter((project) => project.isEmperorTier),
    ...PORTFOLIO_PROJECTS.filter((project) => !project.isEmperorTier),
  ];
  ordered.forEach((source, i) => {
    const { problem, action, result, ...fields } = projects[i].draft as ProjectData;
    const prefix = source.architecture.split(":")[0];
    assert.equal(`${prefix}: ${problem} Action: ${action} Result: ${result}`, source.architecture);
    assert.deepEqual(fields, {
      title: source.title,
      epithet: source.epithet,
      highlight: source.perfMetric,
      summary: source.summary,
      bounty: source.bounty,
      arcTag: source.arcTag,
      category: source.category,
      ownership: source.ownership,
      featured: source.isEmperorTier,
      repoUrl: source.repoUrl ?? "",
      liveUrl: source.liveUrl ?? "",
      stack: source.stack,
      icon: source.kind,
      logo: null,
      pictures: [],
    });
  });
});

test("each hackathon links to its original project by the new id, including the workshop", () => {
  PORTFOLIO_EVENTS.forEach((event, i) => {
    const source = PORTFOLIO_PROJECTS.find((project) => project.id === event.projectId);
    assert.ok(source);
    const linked = projects.find((item) => (item.draft as ProjectData).title === source.title);
    assert.ok(linked);
    assert.deepEqual(hackathons[i].draft, {
      projectId: linked.id,
      title: event.title,
      type: event.eventType,
      dateLabel: event.date,
      location: event.location,
      placement: event.placement,
      summary: event.summary,
      takeaways: [event.takeaway],
      stack: event.stack,
      icon: event.kind,
      featured: event.isFeaturedWin,
      pictures: [],
    });
  });
});

test("certificates retain the displayed dates, notes and skills without inventing files", () => {
  PORTFOLIO_CERTIFICATES.forEach((cert, i) => {
    assert.deepEqual(certificates[i].draft, {
      title: cert.title,
      issuer: cert.issuer,
      dateLabel: cert.year,
      type: cert.certType,
      note: cert.note,
      skills: cert.verifiedSkills,
      icon: cert.kind,
      file: null,
    });
  });
});

test("friends keep the live descriptions and flag marks, with screenshots queued separately", () => {
  const flags = ["goggles", "wrenches", "pencils"];
  assert.equal(ASSETS_TO_UPLOAD.size, NAKAMA_CREW.length);
  NAKAMA_CREW.forEach((friend, i) => {
    assert.deepEqual(friends[i].draft, {
      name: friend.name,
      handle: friend.handle,
      crewRole: friend.crewRole,
      title: friend.discipline,
      description: friend.collabNote,
      siteUrl: friend.portfolioUrl,
      githubUrl: friend.githubUrl,
      location: friend.location,
      stack: friend.stack,
      flag: flags[i],
      accent: friend.accentHex,
      screenshot: null,
    });
    const path = ASSETS_TO_UPLOAD.get(friends[i].id);
    assert.equal(path, friend.previewImageUrl);
    assert.ok(existsSync(new URL(`../../../public${path}`, import.meta.url)));
  });
});

test("pocket pages preserve both bio paragraphs, button destinations, timeline, tags and roles", () => {
  const data = pages.map((item) => item.draft as LogbookPageData);
  assert.deepEqual(data.map((page) => page.tab), ["Bio", "Journey", "Stack", "Crew", "Now"]);
  assert.deepEqual(data[0], {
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
      { type: "button", label: "Request my résumé", href: "/#gl-contact" },
      { type: "facts", facts: [{ label: "Availability", value: "Open for Full-Stack & Frontend Roles" }] },
    ],
  });
  assert.equal(data[1].title, "Experience Timeline");
  assert.deepEqual(data[1].blocks, [{
    type: "timeline",
    entries: BOUNTY_ERAS.map(({ year, role, milestone }) => ({
      label: year, title: role, body: milestone,
    })),
  }]);
  assert.equal(data[2].title, "Core Tools & Production Stack");
  assert.deepEqual(data[2].blocks, [{
    type: "tags",
    groups: [
      { name: "Frontend & UI", tags: ["Next.js", "React 19", "TypeScript", "Tailwind CSS", "Three.js"] },
      { name: "Backend & Systems", tags: ["Node.js", "Laravel / PHP", "Java / JDBC", "PostgreSQL", "MySQL"] },
      { name: "AI, Vision & Agents", tags: ["Gemini API", "OpenCV", "Python", "Agentic Workflows", "RAG"] },
      { name: "Web3, Mobile & Security", tags: ["Flutter", "Polkadot / Ink!", "Firebase", "ISC2 CC", "Docker"] },
    ],
  }]);
  assert.equal(data[3].title, "How I Contribute on Any Crew");
  assert.deepEqual(data[3].blocks, [{
    type: "roles",
    roles: CREW_MATCHER_ROLES.map(({ title, character, focus, color }) => ({
      title, character, body: focus, accent: color,
    })),
  }]);
});

test("Now is a draft with one unlinked now block and no hard-coded music or plans", () => {
  assert.equal(pages[4].publish, false);
  assert.deepEqual(pages[4].draft, {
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
  });
});

test("no mock event, goal or todo survives anywhere in the seed", () => {
  const serialized = JSON.stringify(items);
  const mocks = [
    ...SEA_CHART_DATED_EVENTS,
    ...UNDATED_VOYAGE_PLANS,
    ...PORTFOLIO_PLANNED_TODOS,
  ];
  for (const mock of mocks) {
    assert.ok(!serialized.includes(JSON.stringify(mock.id)));
    assert.ok(!serialized.includes(JSON.stringify(mock.title)));
  }
});

test("unmatched analyses stay intact, featured projects move first and absent links stay empty", async () => {
  const unstructured = { ...PORTFOLIO_PROJECTS[0], id: "plain", architecture: "Unstructured.  " };
  const empty = { ...unstructured, id: "empty", architecture: "Problem:  Action: a Result: b" };
  const event = { ...PORTFOLIO_EVENTS[0], id: "plain" };
  delete unstructured.repoUrl;
  delete event.projectId;
  PORTFOLIO_PROJECTS.push(unstructured, empty);
  PORTFOLIO_EVENTS.push(event);
  try {
    // Re-evaluate the module-level diagnostic against these temporary source records.
    const fixture: typeof import("../src/seed.ts") = await import(
      new URL("../src/seed.ts?fallback", import.meta.url).href
    );
    assert.deepEqual(fixture.UNSPLIT, ["plain", "empty"]);
    const rows = fixture.buildSeed();
    const sorted = rows.filter((row) => row.kind === "project");
    const firstOrdinary = projects.findIndex((row) => !(row.draft as ProjectData).featured);
    [unstructured, empty].forEach((source, i) => {
      const draft = sorted[firstOrdinary + i].draft as ProjectData;
      assert.deepEqual([draft.problem, draft.action, draft.result], [source.architecture, "", ""]);
    });
    assert.equal((sorted[firstOrdinary].draft as ProjectData).repoUrl, "");
    const unlinked = rows.filter((row) => row.kind === "hackathon").at(-1)!;
    assert.notEqual(unlinked.id, sorted[firstOrdinary].id);
    assert.equal((unlinked.draft as { projectId: string | null }).projectId, null);
    assert.equal(PORTFOLIO_PROJECTS.at(-1), empty);
    assert.deepEqual(fixture.buildSeed(), rows);
    assert.deepEqual(fixture.UNSPLIT, ["plain", "empty"]);
  } finally {
    PORTFOLIO_PROJECTS.splice(-2);
    PORTFOLIO_EVENTS.pop();
  }
});
