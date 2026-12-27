import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignIsland,
  currentVoyage,
  fullVoyage,
  shipPosition,
} from "../src/voyage.ts";
import type { PublishedEvent, SeaIsland } from "../src/types.ts";
import { SEA_ISLANDS } from "../../../src/components/portfolio/seaChartIslands.ts";

function makeEvent(
  overrides: Partial<PublishedEvent> & Pick<PublishedEvent, "id" | "startsAt" | "endsAt">,
): PublishedEvent {
  return {
    title: overrides.id,
    type: "meetup",
    timeZone: "Asia/Manila",
    city: "Taguig",
    venue: "Harbor Hall",
    showVenue: true,
    lumaUrl: "",
    organizer: "Straw Hats",
    overview: "",
    island: "dawn",
    attendance: "unanswered",
    summary: "",
    takeaways: [],
    pictures: [],
    ...overrides,
  };
}

function makePrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("currentVoyage", () => {
  it("returns [] when there are no upcoming events, even with attended ended events", () => {
    const now = Date.parse("2026-06-10T00:00:00Z");
    const events: PublishedEvent[] = [
      makeEvent({
        id: "attended-past",
        startsAt: "2026-05-01T08:00:00+08:00",
        endsAt: "2026-05-01T10:00:00+08:00",
        attendance: "attended",
      }),
      makeEvent({
        id: "missed-future",
        startsAt: "2026-06-20T08:00:00+08:00",
        endsAt: "2026-06-20T10:00:00+08:00",
        attendance: "missed",
      }),
      makeEvent({
        id: "ends-exact-now",
        startsAt: "2026-06-09T22:00:00Z",
        endsAt: "2026-06-10T00:00:00Z",
        attendance: "unanswered",
      }),
    ];

    assert.deepEqual(currentVoyage(events, now), []);
  });

  it("includes latest attended ended event by endsAt followed by upcoming events sorted by startsAt", () => {
    const now = Date.parse("2026-06-10T12:00:00Z");
    const events: PublishedEvent[] = [
      makeEvent({
        id: "future-later",
        startsAt: "2026-06-20T09:00:00Z",
        endsAt: "2026-06-20T11:00:00Z",
        attendance: "unanswered",
      }),
      makeEvent({
        id: "ended-attended-earlier",
        startsAt: "2026-06-01T10:00:00Z",
        endsAt: "2026-06-01T12:00:00Z",
        attendance: "attended",
      }),
      makeEvent({
        id: "ended-unanswered-newer",
        startsAt: "2026-06-09T10:00:00Z",
        endsAt: "2026-06-09T12:00:00Z",
        attendance: "unanswered",
      }),
      makeEvent({
        id: "ended-missed-newer",
        startsAt: "2026-06-09T15:00:00Z",
        endsAt: "2026-06-09T18:00:00Z",
        attendance: "missed",
      }),
      makeEvent({
        id: "ended-attended-latest",
        startsAt: "2026-06-05T10:00:00Z",
        endsAt: "2026-06-05T14:00:00Z",
        attendance: "attended",
      }),
      makeEvent({
        id: "underway",
        startsAt: "2026-06-10T11:00:00Z",
        endsAt: "2026-06-10T13:00:00Z",
        attendance: "unanswered",
      }),
      makeEvent({
        id: "underway-missed",
        startsAt: "2026-06-10T11:30:00Z",
        endsAt: "2026-06-10T14:00:00Z",
        attendance: "missed",
      }),
      makeEvent({
        id: "future-sooner",
        startsAt: "2026-06-12T09:00:00Z",
        endsAt: "2026-06-12T11:00:00Z",
        attendance: "attended",
      }),
    ];

    const snapshot = [...events];
    const result = currentVoyage(events, now);

    assert.deepEqual(
      result.map((e) => e.id),
      ["ended-attended-latest", "underway", "future-sooner", "future-later"],
    );
    assert.deepEqual(events, snapshot);
  });

  it("returns upcoming events even when there is no attended ended event", () => {
    const now = Date.parse("2026-06-10T12:00:00Z");
    const events: PublishedEvent[] = [
      makeEvent({
        id: "future-2",
        startsAt: "2026-06-15T10:00:00Z",
        endsAt: "2026-06-15T12:00:00Z",
      }),
      makeEvent({
        id: "future-1",
        startsAt: "2026-06-11T10:00:00Z",
        endsAt: "2026-06-11T12:00:00Z",
      }),
    ];

    assert.deepEqual(
      currentVoyage(events, now).map((e) => e.id),
      ["future-1", "future-2"],
    );
  });

  it("compares instants across mixed timezone offsets", () => {
    const now = Date.parse("2026-05-02T00:00:00Z");
    const events: PublishedEvent[] = [
      // Ends at 2026-05-01T02:00:00Z (looks lexicographically larger than 05:00Z)
      makeEvent({
        id: "ended-manila",
        startsAt: "2026-05-01T08:00:00+08:00",
        endsAt: "2026-05-01T10:00:00+08:00",
        attendance: "attended",
      }),
      // Ends at 2026-05-01T05:00:00Z (actually 3 hours later)
      makeEvent({
        id: "ended-utc",
        startsAt: "2026-05-01T03:00:00Z",
        endsAt: "2026-05-01T05:00:00Z",
        attendance: "attended",
      }),
      // Starts at 2026-05-03T06:00:00Z
      makeEvent({
        id: "up-ny",
        startsAt: "2026-05-03T02:00:00-04:00",
        endsAt: "2026-05-03T04:00:00-04:00",
      }),
      // Starts at 2026-05-03T04:00:00Z (earlier than up-ny despite 12:00 > 02:00 string)
      makeEvent({
        id: "up-manila",
        startsAt: "2026-05-03T12:00:00+08:00",
        endsAt: "2026-05-03T14:00:00+08:00",
      }),
    ];

    assert.deepEqual(
      currentVoyage(events, now).map((e) => e.id),
      ["ended-utc", "up-manila", "up-ny"],
    );
  });
});

describe("fullVoyage", () => {
  it("keeps attended ended and upcoming events, excludes missed/unanswered ended and missed upcoming, sorts by startsAt then id", () => {
    const now = Date.parse("2026-06-10T12:00:00Z");
    const events: PublishedEvent[] = [
      makeEvent({
        id: "tie-b",
        startsAt: "2026-06-15T10:00:00+08:00", // 02:00Z
        endsAt: "2026-06-15T12:00:00+08:00",
      }),
      makeEvent({
        id: "tie-a",
        startsAt: "2026-06-15T02:00:00Z", // same instant as tie-b
        endsAt: "2026-06-15T04:00:00Z",
      }),
      makeEvent({
        id: "ended-attended-2",
        startsAt: "2026-06-05T10:00:00Z",
        endsAt: "2026-06-05T12:00:00Z",
        attendance: "attended",
      }),
      makeEvent({
        id: "ended-attended-1",
        startsAt: "2026-06-01T10:00:00Z",
        endsAt: "2026-06-01T12:00:00Z",
        attendance: "attended",
      }),
      makeEvent({
        id: "ended-missed",
        startsAt: "2026-06-02T10:00:00Z",
        endsAt: "2026-06-02T12:00:00Z",
        attendance: "missed",
      }),
      makeEvent({
        id: "ended-unanswered",
        startsAt: "2026-06-03T10:00:00Z",
        endsAt: "2026-06-03T12:00:00Z",
        attendance: "unanswered",
      }),
      makeEvent({
        id: "future-missed",
        startsAt: "2026-06-12T10:00:00Z",
        endsAt: "2026-06-12T12:00:00Z",
        attendance: "missed",
      }),
      makeEvent({
        id: "underway",
        startsAt: "2026-06-10T11:00:00Z",
        endsAt: "2026-06-10T13:00:00Z",
        attendance: "unanswered",
      }),
    ];

    const snapshot = [...events];
    const result = fullVoyage(events, now);

    assert.deepEqual(
      result.map((e) => e.id),
      ["ended-attended-1", "ended-attended-2", "underway", "tie-a", "tie-b"],
    );
    assert.deepEqual(events, snapshot);
  });

  it("still returns attended ended events when there are no upcoming events", () => {
    const now = Date.parse("2026-07-01T00:00:00Z");
    const events: PublishedEvent[] = [
      makeEvent({
        id: "b",
        startsAt: "2026-06-02T00:00:00Z",
        endsAt: "2026-06-02T02:00:00Z",
        attendance: "attended",
      }),
      makeEvent({
        id: "a",
        startsAt: "2026-06-01T00:00:00Z",
        endsAt: "2026-06-01T02:00:00Z",
        attendance: "attended",
      }),
    ];

    assert.deepEqual(
      fullVoyage(events, now).map((e) => e.id),
      ["a", "b"],
    );
  });
});

describe("shipPosition", () => {
  it("returns { leg: 0, sailed: 0 } for 0 or 1 events", () => {
    const now = Date.parse("2026-06-10T12:00:00Z");
    assert.deepEqual(shipPosition([], now), { leg: 0, sailed: 0 });
    assert.deepEqual(
      shipPosition(
        [
          makeEvent({
            id: "only",
            startsAt: "2026-06-01T00:00:00Z",
            endsAt: "2026-06-01T02:00:00Z",
          }),
        ],
        now,
      ),
      { leg: 0, sailed: 0 },
    );
  });

  it("interpolates along legs, clamps before first and after last, and respects offsets", () => {
    const events: PublishedEvent[] = [
      // 2026-06-01T00:00:00Z
      makeEvent({
        id: "e0",
        startsAt: "2026-06-01T08:00:00+08:00",
        endsAt: "2026-06-01T10:00:00+08:00",
      }),
      // 2026-06-01T04:00:00Z
      makeEvent({
        id: "e1",
        startsAt: "2026-06-01T04:00:00Z",
        endsAt: "2026-06-01T06:00:00Z",
      }),
      // 2026-06-01T12:00:00Z
      makeEvent({
        id: "e2",
        startsAt: "2026-06-01T08:00:00-04:00",
        endsAt: "2026-06-01T10:00:00-04:00",
      }),
    ];

    assert.deepEqual(
      shipPosition(events, Date.parse("2026-05-31T23:00:00Z")),
      { leg: 0, sailed: 0 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-01T00:00:00Z")),
      { leg: 0, sailed: 0 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-01T01:00:00Z")),
      { leg: 0, sailed: 0.25 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-01T04:00:00Z")),
      { leg: 1, sailed: 0 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-01T08:00:00Z")),
      { leg: 1, sailed: 0.5 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-01T12:00:00Z")),
      { leg: 1, sailed: 1 },
    );
    assert.deepEqual(
      shipPosition(events, Date.parse("2026-06-02T00:00:00Z")),
      { leg: 1, sailed: 1 },
    );
  });

  it("never produces NaN when two events start at the same instant", () => {
    const pair: PublishedEvent[] = [
      makeEvent({
        id: "a",
        startsAt: "2026-06-01T08:00:00+08:00",
        endsAt: "2026-06-01T09:00:00+08:00",
      }),
      makeEvent({
        id: "b",
        startsAt: "2026-06-01T00:00:00Z",
        endsAt: "2026-06-01T01:00:00Z",
      }),
    ];

    for (const iso of [
      "2026-05-31T23:00:00Z",
      "2026-06-01T00:00:00Z",
      "2026-06-01T01:00:00Z",
    ]) {
      const pos = shipPosition(pair, Date.parse(iso));
      assert.equal(Number.isNaN(pos.leg), false);
      assert.equal(Number.isNaN(pos.sailed), false);
      assert.ok(pos.sailed >= 0 && pos.sailed <= 1);
    }

    const withMiddleTie: PublishedEvent[] = [
      makeEvent({
        id: "e0",
        startsAt: "2026-06-01T00:00:00Z",
        endsAt: "2026-06-01T01:00:00Z",
      }),
      makeEvent({
        id: "e1",
        startsAt: "2026-06-01T04:00:00Z",
        endsAt: "2026-06-01T05:00:00Z",
      }),
      makeEvent({
        id: "e2",
        startsAt: "2026-06-01T04:00:00Z",
        endsAt: "2026-06-01T05:00:00Z",
      }),
      makeEvent({
        id: "e3",
        startsAt: "2026-06-01T08:00:00Z",
        endsAt: "2026-06-01T09:00:00Z",
      }),
    ];

    const atTie = shipPosition(withMiddleTie, Date.parse("2026-06-01T04:00:00Z"));
    assert.equal(Number.isNaN(atTie.sailed), false);
    assert.deepEqual(atTie, { leg: 2, sailed: 0 });

    const afterTie = shipPosition(withMiddleTie, Date.parse("2026-06-01T06:00:00Z"));
    assert.deepEqual(afterTie, { leg: 2, sailed: 0.5 });
  });
});

describe("assignIsland", () => {
  it("throws only when `all` is empty", () => {
    assert.throws(() =>
      assignIsland({
        all: [],
        history: [],
        neighbours: [],
        onCurrent: [],
        random: () => 0,
      }),
    );

    // Single island excluded by both neighbours and onCurrent still succeeds via relaxation
    assert.equal(
      assignIsland({
        all: ["dawn"],
        history: ["dawn", "dawn"],
        neighbours: ["dawn"],
        onCurrent: ["dawn"],
        random: () => 0.5,
      }),
      "dawn",
    );
  });

  it("picks randomly among least-used islands before any repeats", () => {
    const all: readonly SeaIsland[] = ["dawn", "shells", "orange", "syrup"];
    const history: SeaIsland[] = ["dawn", "shells"];

    const first = assignIsland({
      all,
      history,
      neighbours: [],
      onCurrent: [],
      random: () => 0,
    });
    const second = assignIsland({
      all,
      history,
      neighbours: [],
      onCurrent: [],
      random: () => 0.99,
    });

    assert.equal(first, "orange");
    assert.equal(second, "syrup");
  });

  it("falls back to next least-used when all least-used islands are excluded", () => {
    const all: readonly SeaIsland[] = ["dawn", "shells", "orange", "syrup"];
    // counts: dawn=0, shells=0, orange=1, syrup=2
    const history: SeaIsland[] = ["orange", "syrup", "syrup"];

    const picked = assignIsland({
      all,
      history,
      neighbours: ["dawn"],
      onCurrent: ["shells"],
      random: () => 0,
    });

    assert.equal(picked, "orange");
  });

  it("relaxes onCurrent before neighbours when everything is excluded", () => {
    const all: readonly SeaIsland[] = ["dawn", "shells", "orange"];
    // counts: dawn=0 (neighbour), shells=2 (onCurrent), orange=1 (onCurrent)
    const history: SeaIsland[] = ["orange", "shells", "shells"];

    const picked = assignIsland({
      all,
      history,
      neighbours: ["dawn"],
      onCurrent: ["shells", "orange"],
      random: () => 0,
    });

    // Relaxing onCurrent leaves shells (count 2) and orange (count 1); must pick orange
    assert.equal(picked, "orange");
  });

  it("relaxes neighbours only when every island is a neighbour", () => {
    const all: readonly SeaIsland[] = ["dawn", "shells"];
    const history: SeaIsland[] = ["dawn"];

    const picked = assignIsland({
      all,
      history,
      neighbours: ["dawn", "shells"],
      onCurrent: ["shells"],
      random: () => 0,
    });

    // Both are neighbours, so both exclusions relax and least-used ("shells") wins
    assert.equal(picked, "shells");
  });

  it("does not mutate input arrays", () => {
    const all: SeaIsland[] = ["dawn", "shells", "orange"];
    const history: SeaIsland[] = ["dawn"];
    const neighbours: SeaIsland[] = ["shells"];
    const onCurrent: SeaIsland[] = ["dawn"];

    assignIsland({
      all,
      history,
      neighbours,
      onCurrent,
      random: () => 0.3,
    });

    assert.deepEqual(all, ["dawn", "shells", "orange"]);
    assert.deepEqual(history, ["dawn"]);
    assert.deepEqual(neighbours, ["shells"]);
    assert.deepEqual(onCurrent, ["dawn"]);
  });

  it("distributes evenly with no equal neighbours across a 200-event run", () => {
    const all = Object.keys(SEA_ISLANDS) as SeaIsland[];
    const random = makePrng(42);
    const history: SeaIsland[] = [];

    for (let i = 0; i < 200; i++) {
      const neighbours = i > 0 ? [history[i - 1]] : [];
      const onCurrent = history.slice(-4);
      const picked = assignIsland({
        all,
        history,
        neighbours,
        onCurrent,
        random,
      });

      if (i > 0) {
        assert.notEqual(
          picked,
          history[i - 1],
          `event ${i} repeated neighbour ${picked}`,
        );
      }
      assert.equal(
        onCurrent.includes(picked),
        false,
        `event ${i} duplicated onCurrent island ${picked}`,
      );
      history.push(picked);
    }

    const counts = new Map<SeaIsland, number>();
    for (const island of all) counts.set(island, 0);
    for (const island of history) {
      counts.set(island, (counts.get(island) ?? 0) + 1);
    }

    const values = Array.from(counts.values());
    const min = Math.min(...values);
    const max = Math.max(...values);

    assert.equal(min, Math.floor(200 / all.length));
    assert.equal(max, Math.ceil(200 / all.length));
    assert.ok(max - min <= 1, `expected even distribution, got min=${min}, max=${max}`);
  });
});
