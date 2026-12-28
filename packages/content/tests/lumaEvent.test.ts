import test from "node:test";
import assert from "node:assert/strict";
import { fromLuma, lumaChanges, pastLumaEvents, registrationAt } from "../src/lumaEvent.ts";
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

test("history excludes cancellations and includes an event exactly when it ends", () => {
  const end = Date.parse(base.startsAt) + 2 * 3600_000;
  const cancelled = { ...base, uid: "cancelled", cancelled: true };
  const active = { ...base, uid: "active", title: "Still going", endsAt: new Date(end + 1).toISOString() };
  assert.deepEqual(pastLumaEvents([base], [], end - 1), []);
  assert.deepEqual(pastLumaEvents([base, cancelled, active], [], end), [base]);
});

test("matches manually added stops by title or Luma link and instant, keeping repeat dates", () => {
  const next = { ...base, uid: "next", startsAt: "2027-01-10T18:00:00+08:00" };
  const earlier = { ...base, uid: "earlier", startsAt: "2027-01-08T18:00:00+08:00" };
  const now = Date.parse("2027-02-01T00:00:00Z");
  const startsAt = "2027-01-09T10:00:00Z";
  for (const existing of [
    { title: " NIGHT ", startsAt, lumaUrl: "" },
    { title: "Renamed", startsAt, lumaUrl: "https://luma.com/x/?source=mail" },
  ]) {
    assert.deepEqual(pastLumaEvents([earlier, base, next, { ...next, uid: "copy" }], [existing], now), [next, earlier]);
  }
});

test("a pending registration expires as missed at the end and cannot be bulk published", () => {
  const pending = { ...base, registration: "pending" as const };
  const end = Date.parse(fromLuma(base).endsAt);
  assert.equal(registrationAt(pending, end - 1).registration, "pending");
  const missed = registrationAt(pending, end);
  assert.equal(missed.registration, "missed");
  assert.deepEqual(pastLumaEvents([pending, missed], [], end), []);
  assert.deepEqual(lumaChanges(pending, missed, { attendance: "unanswered" }), { attendance: "missed" });
  assert.deepEqual(lumaChanges(pending, missed, { attendance: "attended" }), {});
  assert.deepEqual(lumaChanges(pending, registrationAt(base, end), { attendance: "unanswered" }), {});
  assert.deepEqual(pastLumaEvents([registrationAt(base, end)], [], end), [base]);
});
