import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { PublishedEvent } from "../packages/content/src/types";
import { isPast, locate, statusLabel } from "../src/components/portfolio/seaChartRoute";
import { voyagePorts } from "../src/components/portfolio/voyagePorts";
import { voyageSample } from "../src/components/portfolio/voyageSample";

const now = Date.parse("2026-01-09T09:00:00Z");
const event = (id: string, overrides: Partial<PublishedEvent> = {}): PublishedEvent => ({
  id, title: "Meetup", type: "", startsAt: "2026-01-09T10:00:00Z", endsAt: "2026-01-09T13:00:00Z",
  timeZone: "Asia/Manila", city: "Taguig", venue: "Tech Loft", showVenue: false,
  lumaUrl: "https://lu.ma/meetup", organizer: "", overview: "Talks", island: "water7",
  attendance: "unanswered", summary: "", takeaways: [], pictures: [], ...overrides,
});

test("one upcoming port uses its own local date and time, with no hidden venue or link", () => {
  const { ports, ship, canSwitch } = voyagePorts([event("one")], now);
  const [port] = ports;
  assert.equal(port.dateLabel, "Jan 9");
  assert.equal(port.timeLabel, "6:00 PM – 9:00 PM");
  assert.equal(port.islandName, "Water 7");
  assert.equal(port.location, "Taguig");
  assert.equal(port.lumaUrl, "");
  assert.deepEqual(port.agenda, []);
  assert.equal(port.summary, "");
  assert.equal(canSwitch, false);
  assert.equal(ship.progress, 0);
  assert.equal(locate(1, ports).docked, 0);
  assert.equal(locate(1, ports).route, 0);
});

test("dates span local midnights, calendar years and the daylight saving change", () => {
  const [overnight, dst] = voyagePorts([
    event("new-year", { startsAt: "2026-12-31T15:00:00Z", endsAt: "2026-12-31T18:00:00Z" }),
    event("dst", { timeZone: "America/New_York", startsAt: "2027-03-14T04:00:00Z", endsAt: "2027-03-14T08:00:00Z" }),
  ], now).ports;
  assert.equal(overnight.dateLabel, "Dec 31, 2026 – Jan 1, 2027");
  assert.equal(overnight.year, "2026");
  assert.equal(overnight.multiDay, true);
  assert.equal(dst.dateLabel, "Mar 13 – Mar 14");
  assert.equal(dst.timeLabel, "11:00 PM – 4:00 AM");
});

test("an in-progress event changes at its end, including its public fields and dialog content", () => {
  const attended = event("today", {
    attendance: "attended", blurb: "Short", summary: "Notes", highlight: "10 demos",
    agenda: [" ", "6:00 PM · Welcome"], takeaways: [" ", "Lesson"],
    pictures: [{ path: "one.webp", width: 10, height: 10, caption: "" }],
  });
  const end = Date.parse(attended.endsAt);
  const [before] = voyagePorts([attended], end - 1).ports;
  assert.equal(statusLabel(before, end - 1), "Going");
  assert.equal(isPast(before, end), true);
  assert.equal(before.eventOverview, "Talks");
  assert.deepEqual(before.agenda, ["6:00 PM · Welcome"]);
  assert.equal(before.personalInsight, "");
  assert.equal(before.summary, "Short");
  assert.deepEqual(before.pictures, []);
  assert.equal(before.location, "Taguig");
  assert.equal(before.lumaUrl, "");
  const current = voyagePorts([attended], end);
  assert.deepEqual(current.ports, []);
  assert.equal(current.canSwitch, true);
  const [past] = voyagePorts([attended], end, true).ports;
  assert.equal(statusLabel(past, end), "Attended");
  assert.equal(past.location, "Tech Loft, Taguig");
  assert.equal(past.lumaUrl, attended.lumaUrl);
  assert.equal(past.personalInsight, "Notes");
  assert.equal(past.highlightStat, "10 demos");
  assert.deepEqual(past.keyTakeaways, ["Lesson"]);
  assert.deepEqual(past.pictures, attended.pictures);
  assert.deepEqual(past.agenda, []);
  assert.equal(past.eventOverview, "");
});

test("an explicitly public venue is available early and blanks add no punctuation", () => {
  const { ports } = voyagePorts([
    event("a", { showVenue: true }), event("b", { showVenue: true, venue: " ", lumaUrl: " " }),
  ], now);
  assert.equal(ports[0].location, "Tech Loft, Taguig");
  assert.equal(ports[0].lumaUrl, "https://lu.ma/meetup");
  assert.equal(ports[1].location, "Taguig");
  assert.equal(ports[1].lumaUrl, "");
});

test("same-day ports use elapsed time, and scrolling to the ship accounts for docking pauses", () => {
  const morning = event("morning", {
    startsAt: "2026-01-09T06:00:00Z", endsAt: "2026-01-09T08:00:00Z", attendance: "attended",
  });
  const yesterday = event("yesterday", {
    startsAt: "2026-01-08T06:00:00Z", endsAt: "2026-01-08T08:00:00Z", attendance: "attended",
  });
  const events = [event("evening"), event("missed", { attendance: "missed" }), yesterday, morning];
  const current = voyagePorts(events, now);
  assert.deepEqual(current.ports.map(p => p.id), ["morning", "evening"]);
  assert.equal(current.canSwitch, true);
  assert.equal(current.ship.sailed, 0.75);
  assert.deepEqual(current.ports.map(p => isPast(p, now)), [true, false]);
  const full = voyagePorts(events, now, true);
  assert.deepEqual(full.ports.map(p => p.id), ["yesterday", "morning", "evening"]);
  assert.equal(full.ship.route, 0.875);
  assert.ok(Math.abs(locate(full.ship.progress, full.ports).route - full.ship.route) < 1e-6);
  assert.equal(voyagePorts([morning, events[0]], now).canSwitch, false);
});

test("empty and unconfirmed history stays adrift without a switch", () => {
  const ended = event("pending", { endsAt: "2026-01-09T13:00:00Z" });
  for (const events of [[], [ended]]) {
    const voyage = voyagePorts(events, Date.parse(ended.endsAt));
    assert.deepEqual(voyage.ports, []);
    assert.equal(voyage.canSwitch, false);
  }
});

test("sample dates bracket the supplied clock and the forty earlier islands span years", () => {
  const sample = voyageSample(now);
  const current = voyagePorts(sample, now);
  const full = voyagePorts(sample, now, true);
  assert.equal(current.ports.length, 5);
  assert.equal(full.ports.length, 45);
  assert.ok(new Set(full.ports.map(p => p.year)).size > 1);
  assert.equal(full.ship.leg, 40);
  assert.ok(full.ship.sailed > 0 && full.ship.sailed < 1);
  assert.equal(current.ports[0].dateLabel, "Jan 8");
  assert.equal(current.ports[1].dateLabel, "Jan 10");
});
