import test from "node:test";
import assert from "node:assert/strict";
import { fromLuma, lumaChanges } from "../src/lumaEvent.ts";
import type { LumaEvent } from "../src/types.ts";

const base: LumaEvent = {
  uid: "a", title: "Night", startsAt: "2027-01-09T18:00:00+08:00", endsAt: null, timeZone: "Asia/Manila",
  location: "Hall 1, Makati", city: "Makati", meetingUrl: "", lumaUrl: "https://lu.ma/x", organizer: "Org", description: "About", cancelled: false,
};

test("an event without an end lasts two hours, and an online one has no venue", () => {
  assert.equal(Date.parse(fromLuma(base).endsAt) - Date.parse(base.startsAt), 7200_000);
  assert.equal(fromLuma({ ...base, location: "https://zoom.us/j/1", city: "Online" }).venue, "");
});

test("a sync changes only fields Rey has not edited", () => {
  const after = { ...base, title: "Big Night", location: "Hall 2, Makati" };
  const item = { ...fromLuma(base), title: "My own title" };
  assert.deepEqual(lumaChanges(base, after, item), { venue: "Hall 2, Makati" });
  assert.deepEqual(lumaChanges(base, base, item), {});
});
