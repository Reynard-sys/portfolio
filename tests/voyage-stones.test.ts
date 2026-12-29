import { test } from "node:test";
import { strict as assert } from "node:assert";
import { toSiteContent } from "../src/lib/content/adapt";

const row = (id: string, kind: string, data: Record<string, unknown>) => ({ id, kind, position: 0, data });
const event = (id: string, data: Record<string, unknown> = {}) => row(id, "event", {
  title: id, startsAt: "2025-01-09T10:00:00Z", endsAt: "2025-01-09T13:00:00Z", timeZone: "Asia/Manila",
  city: "Taguig", organizer: "GDG", attendance: "attended", ...data,
});
const titles = (rows: ReturnType<typeof row>[]) => toSiteContent(rows).hackathons.map((h) => h.title);

test("attended past events join Hackathons and events by themselves, newest first, after written ones", () => {
  assert.deepEqual(titles([
    event("old"),
    event("new", { startsAt: "2025-03-01T10:00:00Z", endsAt: "2025-03-01T12:00:00Z" }),
    event("missed", { attendance: "missed" }),
    event("unanswered", { attendance: "unanswered" }),
    event("ahead", { startsAt: "2999-01-01T10:00:00Z", endsAt: "2999-01-01T12:00:00Z" }),
    row("h", "hackathon", { title: "Written" }),
  ]), ["Written", "new", "old"]);
});

test("a written entry replaces the automatic one for its event", () => {
  assert.deepEqual(titles([event("e"), row("h", "hackathon", { title: "Fuller", eventIds: ["e"] })]), ["Fuller"]);
});

test("an event with no notes still reads properly", () => {
  const [stone] = toSiteContent([event("e", { endsAt: "2025-01-11T10:00:00Z" })]).hackathons;
  assert.equal(stone.summary, "Hosted by GDG.");
  assert.equal(stone.placement, "Attendee");
  assert.match(stone.date, /^Jan 9\s–\s11, 2025$/);
});
